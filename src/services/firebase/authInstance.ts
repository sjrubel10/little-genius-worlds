import * as FirebaseAuth from 'firebase/auth';
import type { FirebaseApp } from 'firebase/app';
import * as secure from '../storage/secure';

// Only the React Native build of firebase/auth has this export, so the shared typings omit it.
const { getReactNativePersistence } = FirebaseAuth as unknown as {
  getReactNativePersistence(storage: {
    getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void>; removeItem(k: string): Promise<void>;
  }): FirebaseAuth.Persistence;
};

/** Sign-in tokens live in the Keychain / Android Keystore, never in SQLite. */
export const createAuth = (app: FirebaseApp) =>
  FirebaseAuth.initializeAuth(app, {
    persistence: getReactNativePersistence({ getItem: secure.getItem, setItem: secure.setItem, removeItem: secure.removeItem }),
  });
