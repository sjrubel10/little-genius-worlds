import {
  collection, deleteDoc, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, setDoc, startAfter,
  Timestamp, where, writeBatch, type Firestore, type QueryDocumentSnapshot,
} from 'firebase/firestore/lite';
import { packInfoSchema, type PackInfo } from '../../content/schema';
import { mergeChild, mergeProgress, mergeReward } from '../../core/rules';
import type { Entity } from '../../database/repositories';
import type { Child, Progress, Reward } from '../../types';
import type { CloudGateway, PullPage, SyncRecord } from '../sync/engine';

const ENTITIES: Entity[] = ['children', 'progress', 'gameResults', 'rewards'];
const PAGE = 300;
/** Commits can become visible slightly out of order; re-reading a little is safe because merges are idempotent. */
const OVERLAP_MS = 30_000;

const merge = (entity: Entity, cloud: SyncRecord, mine: SyncRecord): SyncRecord => {
  if (entity === 'children') return mergeChild(cloud as Child, mine as Child);
  if (entity === 'progress') return mergeProgress(cloud as Progress, mine as Progress);
  if (entity === 'rewards') return mergeReward(cloud as Reward, mine as Reward);
  return cloud; // a finished game never changes
};

/** Data layout: parents/{uid}/{children|progress|gameResults|rewards|tombstones}/{id} */
export class FirestoreGateway implements CloudGateway {
  constructor(private db: Firestore, private uid: string) {}
  private col(name: Entity | 'tombstones') { return collection(this.db, 'parents', this.uid, name); }

  push(entity: Entity, value: SyncRecord) {
    const childId = 'childId' in value ? value.childId : value.id;
    return runTransaction(this.db, async (tx) => {
      if ((await tx.get(doc(this.col('tombstones'), childId))).exists()) return 'deleted' as const;
      const ref = doc(this.col(entity), value.id);
      const old = await tx.get(ref);
      let next: SyncRecord = value;
      if (old.exists()) {
        const { syncedAt: _ignored, ...cloud } = old.data();
        next = merge(entity, cloud as unknown as SyncRecord, value);
      }
      if ('parentId' in next) next = { ...next, parentId: this.uid };
      tx.set(ref, { ...next, syncedAt: serverTimestamp() });
      return 'ok' as const;
    });
  }

  async deleteChild(childId: string) {
    // The tombstone goes first: from then on no other device can upload data for this child.
    await setDoc(doc(this.col('tombstones'), childId), { syncedAt: serverTimestamp() });
    await deleteDoc(doc(this.col('children'), childId));
    for (const e of ENTITIES.slice(1)) await deleteWhere(this.db, () => query(this.col(e), where('childId', '==', childId), limit(PAGE)));
  }

  async pull(cursor: string | null): Promise<PullPage> {
    const since = Timestamp.fromMillis(Math.max(0, Number(cursor ?? 0) - OVERLAP_MS));
    let newest = Number(cursor ?? 0);
    const read = async (name: Entity | 'tombstones') => {
      const found: QueryDocumentSnapshot[] = [];
      for (;;) {
        const after = found.at(-1);
        const base = query(this.col(name), where('syncedAt', '>', since), orderBy('syncedAt'), limit(PAGE));
        const { docs } = await getDocs(after ? query(base, startAfter(after)) : base);
        found.push(...docs);
        for (const d of docs) newest = Math.max(newest, (d.get('syncedAt') as Timestamp).toMillis());
        if (docs.length < PAGE) return found;
      }
    };
    const records: PullPage['records'] = [];
    for (const entity of ENTITIES)
      for (const d of await read(entity)) {
        const { syncedAt: _ignored, ...value } = d.data();
        records.push({ entity, value: value as unknown as SyncRecord });
      }
    const deletedChildren = (await read('tombstones')).map((d) => d.id);
    return { records, deletedChildren, cursor: String(newest) };
  }
}

async function deleteWhere(db: Firestore, next: () => ReturnType<typeof query>) {
  for (;;) {
    const { docs } = await getDocs(next());
    if (!docs.length) return;
    const batch = writeBatch(db);
    docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export const CONSENT_VERSION = 1;
export const saveConsent = (db: Firestore, uid: string) =>
  setDoc(doc(db, 'parents', uid), { consentVersion: CONSENT_VERSION, consentAt: serverTimestamp() });

export async function deleteAllParentData(db: Firestore, uid: string) {
  for (const name of [...ENTITIES, 'tombstones']) {
    const col = collection(db, 'parents', uid, name);
    await deleteWhere(db, () => query(col, limit(PAGE)));
  }
  await deleteDoc(doc(db, 'parents', uid));
}

export async function fetchCatalogue(db: Firestore): Promise<PackInfo[]> {
  const { docs } = await getDocs(query(collection(db, 'contentPacks'), where('published', '==', true), limit(100)));
  // One malformed entry must not hide the others.
  return docs.flatMap((d) => {
    const r = packInfoSchema.safeParse({ ...d.data(), id: d.id });
    return r.success ? [r.data] : [];
  });
}
