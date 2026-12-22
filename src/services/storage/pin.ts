import * as Crypto from 'expo-crypto';
import { createPin } from '../../core/pin';
import * as secure from './secure';

export const pin = createPin({
  get: secure.getItem,
  set: secure.setItem,
  remove: secure.removeItem,
  hash: (t) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, t),
  salt: () => Crypto.randomUUID(),
  now: Date.now,
});
