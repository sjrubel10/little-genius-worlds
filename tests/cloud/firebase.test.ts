/** The real gateway, the real security rules and real accounts, against the Firebase emulators. */
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, getAuth, signInWithCustomToken, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, setLogLevel } from 'firebase/firestore/lite';
import { connectStorageEmulator, getBytes, getStorage, ref, uploadBytes } from 'firebase/storage';
import { deleteAllParentData, fetchCatalogue, FirestoreGateway, saveConsent } from '../../src/services/firebase/gateway';
import { SyncEngine } from '../../src/services/sync/engine';
import { kid, openRepo } from '../core/helpers';

setLogLevel('silent'); // refusals are expected here
const projectId = 'demo-genius';
const apps: FirebaseApp[] = [];
let n = 0;
function connect() {
  const app = initializeApp({ projectId, apiKey: 'demo', storageBucket: `${projectId}.appspot.com` }, `app${++n}`);
  apps.push(app);
  const [auth, db, storage] = [getAuth(app), getFirestore(app), getStorage(app)];
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
  return { auth, db, storage };
}
async function parent(email = `p${Date.now()}-${++n}@example.com`, consent = true) {
  const c = connect();
  const { user } = await createUserWithEmailAndPassword(c.auth, email, 'secret-123');
  if (consent) await saveConsent(c.db, user.uid);
  return { ...c, uid: user.uid, user, email, gateway: new FirestoreGateway(c.db, user.uid) };
}
const refused = (work: Promise<unknown>) => expect(work).rejects.toMatchObject({ code: expect.stringMatching(/permission-denied|unauthorized/) });
afterAll(() => Promise.all(apps.map((a) => deleteApp(a))));

test('accounts: wrong password is refused, the right one signs in', async () => {
  const p = await parent();
  const other = connect();
  await expect(signInWithEmailAndPassword(other.auth, p.email, 'wrong-pass')).rejects.toMatchObject({ code: expect.stringMatching(/wrong-password|invalid-credential/) });
  expect((await signInWithEmailAndPassword(other.auth, p.email, 'secret-123')).user.uid).toBe(p.uid);
});

test('two devices end up with the same data, and a deletion reaches both', async () => {
  const p = await parent();
  const [a, b] = [await openRepo('a'), await openRepo('b')];
  const [syncA, syncB] = [new SyncEngine(a.repo, p.gateway), new SyncEngine(b.repo, p.gateway)];
  const child = await a.repo.createChild(kid);
  await a.repo.recordLesson(child.id, 'math.addition', { score: 60, seconds: 30, completed: true });
  await a.repo.recordGame(child.id, 'memory-match', 1, 80, 40);
  expect(await syncA.sync()).toMatchObject({ failed: 0 });
  expect(await syncB.sync()).toMatchObject({ failed: 0 });
  expect(await b.repo.progress(child.id)).toMatchObject([{ lessonId: 'math.addition', score: 60, status: 'completed' }]);
  expect((await b.repo.rewards(child.id)).length).toBe((await a.repo.rewards(child.id)).length);

  // Both practise the same lesson while offline. The best score wins on both, whoever syncs last.
  await a.repo.recordLesson(child.id, 'math.addition', { score: 90, seconds: 10, completed: true });
  await b.repo.recordLesson(child.id, 'math.addition', { score: 70, seconds: 10, completed: true });
  await syncA.sync(); await syncB.sync(); await syncA.sync();
  for (const r of [a, b]) expect((await r.repo.progress(child.id))[0]!.score).toBe(90);

  await b.repo.deleteChild(child.id);
  await syncB.sync(); await syncA.sync();
  expect(await a.repo.children()).toEqual([]);
  for (const c of ['children', 'progress', 'gameResults', 'rewards']) expect((await getDocs(collection(p.db, 'parents', p.uid, c))).size).toBe(0);
  expect(await a.repo.pendingCount()).toBe(0);
});

test('nobody else can read or write a family', async () => {
  const [p, stranger, nobody] = [await parent(), await parent(), connect()];
  const { repo } = await openRepo('x');
  const child = await repo.createChild(kid);
  await p.gateway.push('children', child);
  for (const db of [stranger.db, nobody.db]) {
    await refused(getDoc(doc(db, 'parents', p.uid)));
    await refused(getDocs(collection(db, 'parents', p.uid, 'children')));
    await refused(getDoc(doc(db, 'parents', p.uid, 'children', child.id)));
    await refused(setDoc(doc(db, 'parents', p.uid, 'tombstones', child.id), { syncedAt: serverTimestamp() }));
    await refused(deleteDoc(doc(db, 'parents', p.uid, 'children', child.id)));
  }
});

test('invalid data is refused', async () => {
  const p = await parent();
  const { repo } = await openRepo('y');
  const child = await repo.createChild(kid);
  const at = (c: string, id: string) => doc(p.db, 'parents', p.uid, c, id);
  const good = { ...child, parentId: p.uid, syncedAt: serverTimestamp() };
  await refused(setDoc(at('children', child.id), { ...good, address: 'private' }));
  await refused(setDoc(at('children', child.id), { ...good, age: 40 }));
  await refused(setDoc(at('children', child.id), { ...good, syncedAt: new Date(0) }));
  await setDoc(at('children', child.id), good);
  const id = `${child.id}:math.addition`;
  const progress = { id, childId: child.id, lessonId: 'math.addition', status: 'completed', score: 80, timeSpent: 5, lastPosition: 0, updatedAt: 1, syncedAt: serverTimestamp() };
  await setDoc(at('progress', id), progress);
  await refused(setDoc(at('progress', id), { ...progress, score: 10 }));
  await refused(setDoc(at('progress', id), { ...progress, status: 'in_progress' }));
  await refused(setDoc(at('progress', 'other'), progress));
});

test('without consent nothing about a child is stored', async () => {
  const p = await parent(undefined, false);
  const child = await (await openRepo('z')).repo.createChild(kid);
  await refused(p.gateway.push('children', child));
});

test('deleting the account removes everything', async () => {
  const p = await parent();
  const { repo } = await openRepo('d');
  const child = await repo.createChild(kid);
  await repo.recordLesson(child.id, 'math.addition', { score: 60, seconds: 30, completed: true });
  await new SyncEngine(repo, p.gateway).sync();
  await deleteAllParentData(p.db, p.uid);
  for (const c of ['children', 'progress', 'rewards', 'tombstones']) expect((await getDocs(collection(p.db, 'parents', p.uid, c))).size).toBe(0);
  expect((await getDoc(doc(p.db, 'parents', p.uid))).exists()).toBe(false);
  await deleteUser(p.user);
});

test('content packs: only an admin writes, everyone sees only published ones, and admins cannot see children', async () => {
  const admin = connect();
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  // The emulator accepts unsigned tokens; the real service only accepts ones signed with the project's key.
  const now = Math.floor(Date.now() / 1000);
  await signInWithCustomToken(admin.auth, `${part({ alg: 'none', typ: 'JWT' })}.${part({ uid: 'admin', claims: { admin: true }, iat: now, exp: now + 3600, iss: 'x@demo', sub: 'x@demo', aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit' })}.`);
  const p = await parent();
  const pack = { version: 1, title: { bn: 'ক', en: 'A', ar: 'ا', hi: 'क' }, url: 'https://example.com/a.json', sizeBytes: 10, sha256: 'a'.repeat(64) };
  await setDoc(doc(admin.db, 'contentPacks', 'ready'), { ...pack, published: true });
  await setDoc(doc(admin.db, 'contentPacks', 'draft'), { ...pack, published: false });
  await setDoc(doc(admin.db, 'contentPacks', 'broken'), { published: true });
  expect((await fetchCatalogue(connect().db)).map((x) => x.id)).toEqual(['ready']);
  await refused(getDoc(doc(p.db, 'contentPacks', 'draft')));
  await refused(setDoc(doc(p.db, 'contentPacks', 'ready'), { ...pack, published: true }));
  await refused(getDocs(collection(admin.db, 'parents', p.uid, 'children')));

  const bytes = new Uint8Array([1, 2, 3]);
  await uploadBytes(ref(admin.storage, 'packs/a.json'), bytes);
  expect((await getBytes(ref(connect().storage, 'packs/a.json'))).byteLength).toBe(3);
  await refused(uploadBytes(ref(p.storage, 'packs/a.json'), bytes));
  await refused(uploadBytes(ref(p.storage, 'children/drawing.png'), bytes));
});
