/**
 * Firebase wiring. Keys come from EXPO_PUBLIC_FIREBASE_* (see .env.example). These are public client
 * identifiers; access is controlled by firestore.rules. Without them the app runs fully offline.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore/lite';
import { createAuth } from './authInstance';
import { deleteAllParentData, FirestoreGateway, saveConsent } from './gateway';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
export const cloudConfigured = Boolean(config.apiKey && config.projectId && config.appId);

let services: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null;
export function firebase() {
  if (!cloudConfigured) throw new Error('Cloud is not configured');
  if (!services) {
    const app = initializeApp(config);
    services = { app, auth: createAuth(app), db: getFirestore(app) };
  }
  return services;
}

export const watchParent = (cb: (p: { uid: string; email: string | null } | null) => void) =>
  cloudConfigured ? onAuthStateChanged(firebase().auth, (u) => cb(u && { uid: u.uid, email: u.email })) : () => undefined;

export async function registerParent(email: string, password: string) {
  const { user } = await createUserWithEmailAndPassword(firebase().auth, email.trim(), password);
  await saveConsent(firebase().db, user.uid);
}
export async function loginParent(email: string, password: string) {
  const { user } = await signInWithEmailAndPassword(firebase().auth, email.trim(), password);
  await saveConsent(firebase().db, user.uid);
}
export const logoutParent = () => signOut(firebase().auth);
export const resetPassword = (email: string) => sendPasswordResetEmail(firebase().auth, email.trim());

export async function confirmPassword(password: string) {
  const user = firebase().auth.currentUser;
  if (!user?.email) throw new Error('Not signed in');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  return user;
}
export async function deleteParentAccount(password: string) {
  const user = await confirmPassword(password);
  await deleteAllParentData(firebase().db, user.uid);
  await deleteUser(user);
}
export const gatewayFor = (uid: string) => new FirestoreGateway(firebase().db, uid);
