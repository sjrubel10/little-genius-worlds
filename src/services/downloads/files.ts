import { Directory, File, Paths } from 'expo-file-system';
import type { PackFiles } from './manager';

const folder = () => {
  const d = new Directory(Paths.document, 'packs');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};
// iOS moves the app container on updates, so only the file name is stored, not the full path.
const file = (name: string) => new File(folder(), name);

export const packFiles: PackFiles = {
  freeBytes: () => Paths.availableDiskSpace,
  async download(url, name, onProgress) {
    const part = file(`${name}.part`);
    if (part.exists) part.delete();
    const task = File.createDownloadTask(url, part, {
      onProgress: ({ bytesWritten, totalBytes }) => { if (totalBytes > 0) onProgress(bytesWritten / totalBytes); },
    });
    await task.downloadAsync();
    const sha256 = await part.digest('SHA-256');
    const size = part.size ?? 0;
    const target = file(name);
    if (target.exists) target.delete();
    await part.move(target);
    return { path: name, size, sha256 };
  },
  read: (name) => file(name).text(),
  async remove(name) {
    const f = file(name);
    if (f.exists) f.delete();
  },
};
