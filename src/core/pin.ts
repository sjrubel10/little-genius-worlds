import { pinSchema } from '../content/schema';

export interface PinDeps {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  hash(text: string): Promise<string>;
  salt(): string;
  now(): number;
}
export type PinCheck = { ok: true } | { ok: false; waitSeconds: number };

const KEY = 'lgw.pin';
const TRIES = 'lgw.pin.tries';
const FREE_TRIES = 5;

/** The parent gate. Wrong tries survive an app restart, so a child cannot reset the wait. */
export function createPin(d: PinDeps) {
  const tries = async () => JSON.parse((await d.get(TRIES)) ?? '{"count":0,"until":0}') as { count: number; until: number };
  return {
    exists: async () => (await d.get(KEY)) !== null,
    async save(pin: string) {
      pinSchema.parse(pin);
      const salt = d.salt();
      await d.set(KEY, `${salt}:${await d.hash(salt + pin)}`);
      await d.remove(TRIES);
    },
    async check(pin: string): Promise<PinCheck> {
      const t = await tries();
      if (t.until > d.now()) return { ok: false, waitSeconds: Math.ceil((t.until - d.now()) / 1000) };
      const [salt, hash] = ((await d.get(KEY)) ?? ':').split(':');
      if (hash && (await d.hash(salt + pin)) === hash) {
        await d.remove(TRIES);
        return { ok: true };
      }
      const count = t.count + 1;
      const wait = count < FREE_TRIES ? 0 : Math.min(30 * 2 ** (count - FREE_TRIES), 3600);
      await d.set(TRIES, JSON.stringify({ count, until: wait ? d.now() + wait * 1000 : 0 }));
      return { ok: false, waitSeconds: wait };
    },
    async clear() { await d.remove(KEY); await d.remove(TRIES); },
  };
}
