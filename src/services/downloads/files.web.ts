import type { PackFiles } from './manager';

/** Packs are a native feature for now. The PWA will add an IndexedDB version of this interface. */
const unsupported = async (): Promise<never> => { throw new Error('Content packs are not available in the web preview'); };
export const packFiles: PackFiles = { freeBytes: () => 0, download: unsupported, read: unsupported, remove: async () => undefined };
