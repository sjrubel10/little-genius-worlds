/** Installs content packs: space check, retry, checksum, validation, then a single switch to the new version. */
import { setDownloadedPacks } from '../../content';
import { packSchema, type Pack, type PackInfo } from '../../content/schema';
import type { Repository } from '../../database/repositories';

export interface PackFiles {
  freeBytes(): number;
  /** Writes to `name`; must reject if the transfer stops early. */
  download(url: string, name: string, onProgress: (fraction: number) => void): Promise<{ path: string; size: number; sha256: string }>;
  read(path: string): Promise<string>;
  remove(path: string): Promise<void>;
}
export type DownloadErrorCode = 'storage' | 'network' | 'corrupt';
export class DownloadError extends Error {
  constructor(readonly code: DownloadErrorCode) { super(code); }
}

export class DownloadManager {
  constructor(
    private repo: Repository, private files: PackFiles,
    private wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  async install(info: PackInfo, onProgress: (fraction: number) => void = () => undefined) {
    if (this.files.freeBytes() < info.sizeBytes * 2 + 5_000_000) throw new DownloadError('storage');
    const old = (await this.repo.downloads()).find((d) => d.contentId === info.id);
    if (old && old.version >= info.version) return;
    let last: DownloadErrorCode = 'network';
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await this.wait(1000 * 2 ** attempt);
      let file;
      try {
        file = await this.files.download(info.url, `${info.id}-v${info.version}.json`, onProgress);
      } catch {
        last = 'network';
        continue;
      }
      const pack = file.sha256 === info.sha256 ? await this.parse(file.path) : null;
      if (!pack || pack.packId !== info.id || pack.version !== info.version) {
        await this.files.remove(file.path);
        last = 'corrupt';
        continue;
      }
      await this.repo.saveDownload({ contentId: info.id, path: file.path, size: file.size, status: 'ready', version: info.version });
      // The previous version stays usable until this point.
      if (old && old.path !== file.path) await this.files.remove(old.path);
      await this.load();
      return;
    }
    throw new DownloadError(last);
  }

  async remove(id: string) {
    const d = (await this.repo.downloads()).find((x) => x.contentId === id);
    if (!d) return;
    await this.repo.removeDownload(id);
    await this.files.remove(d.path);
    await this.load();
  }

  /** Makes installed packs available. A damaged file is dropped so it can be downloaded again. */
  async load() {
    const packs: Pack[] = [];
    for (const d of await this.repo.downloads()) {
      const p = await this.parse(d.path);
      if (p) packs.push(p);
      else await this.repo.removeDownload(d.contentId);
    }
    setDownloadedPacks(packs);
  }

  private async parse(path: string): Promise<Pack | null> {
    try {
      const r = packSchema.safeParse(JSON.parse(await this.files.read(path)));
      return r.success ? r.data : null;
    } catch {
      return null;
    }
  }
}
