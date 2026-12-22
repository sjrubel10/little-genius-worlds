import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { allPoems, builtInPoems } from '../../src/content';
import type { PackInfo } from '../../src/content/schema';
import { DownloadManager, type PackFiles } from '../../src/services/downloads/manager';
import { openRepo } from './helpers';

const sha = (b: string | Buffer) => crypto.createHash('sha256').update(b).digest('hex');
const pack = (version: number) => JSON.stringify({
  packId: 'spring', version, license: 'test',
  poems: [{ id: 'spring-1', language: 'en', ageMin: 3, ageMax: 8, emoji: '🌷', color: '#FFFFFF', title: `Spring ${version}`, lines: ['One'] }],
});

let server: http.Server;
let dir = '';
let cut = 0; // how many of the next replies break off half way
let requests = 0;
let free = 1e9;
const served = new Map<string, string>();
const info = (version: number, body = pack(version)): PackInfo => {
  served.set(`/v${version}`, body);
  const { port } = server.address() as AddressInfo;
  return {
    id: 'spring', version, title: { bn: 'x', en: 'x', ar: 'x', hi: 'x' }, url: `http://127.0.0.1:${port}/v${version}`,
    sizeBytes: body.length, sha256: sha(pack(version)),
  };
};
const files: PackFiles = {
  freeBytes: () => free,
  async download(url, name, onProgress) {
    const body = Buffer.from(await (await fetch(url)).arrayBuffer());
    fs.writeFileSync(path.join(dir, name), body);
    onProgress(1);
    return { path: name, size: body.length, sha256: sha(body) };
  },
  read: async (n) => fs.readFileSync(path.join(dir, n), 'utf8'),
  remove: async (n) => fs.rmSync(path.join(dir, n), { force: true }),
};

beforeAll((ready) => {
  server = http.createServer((req, res) => {
    requests++;
    const body = Buffer.from(served.get(req.url!)!);
    res.setHeader('Content-Length', body.length);
    if (cut <= 0) return res.end(body);
    cut--;
    res.write(body.subarray(0, 20));
    setTimeout(() => res.destroy(), 5);
  }).listen(0, '127.0.0.1', ready);
});
afterAll((closed) => { server.close(() => closed()); server.closeAllConnections(); });
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgw-')); cut = 0; requests = 0; free = 1e9; });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
const make = async () => {
  const { repo } = await openRepo();
  return { repo, m: new DownloadManager(repo, files, async () => undefined) };
};

test('installs a pack, shows its content, and removes it again', async () => {
  const { m, repo } = await make();
  await m.install(info(1));
  expect(allPoems()).toHaveLength(builtInPoems.length + 1);
  expect(await repo.downloads()).toMatchObject([{ contentId: 'spring', version: 1, status: 'ready' }]);
  await m.remove('spring');
  expect(allPoems()).toHaveLength(builtInPoems.length);
  expect(fs.readdirSync(dir)).toEqual([]);
});
test('an interrupted download is retried', async () => {
  const { m, repo } = await make();
  cut = 2;
  await m.install(info(1));
  expect(requests).toBe(3);
  expect(await repo.downloads()).toHaveLength(1);
});
test('a connection that keeps failing reports an error and installs nothing', async () => {
  const { m, repo } = await make();
  cut = 9;
  await expect(m.install(info(1))).rejects.toMatchObject({ code: 'network' });
  expect(await repo.downloads()).toEqual([]);
});
test('changed or invalid files are refused', async () => {
  const { m, repo } = await make();
  await expect(m.install(info(1, pack(1).replace('One', 'Bad')))).rejects.toMatchObject({ code: 'corrupt' });
  const wrong = JSON.stringify({ packId: 'spring', version: 1, license: 'x', poems: [{ id: 'x' }] });
  await expect(m.install({ ...info(1, wrong), sha256: sha(wrong) })).rejects.toMatchObject({ code: 'corrupt' });
  expect(await repo.downloads()).toEqual([]);
  expect(fs.readdirSync(dir)).toEqual([]);
});
test('a failed update keeps the old version; a good one replaces it', async () => {
  const { m } = await make();
  await m.install(info(1));
  const v2 = info(2);
  cut = 9;
  await expect(m.install(v2)).rejects.toThrow();
  expect(allPoems().at(-1)!.title).toBe('Spring 1');
  cut = 0;
  await m.install(v2);
  expect(allPoems().at(-1)!.title).toBe('Spring 2');
  expect(fs.readdirSync(dir)).toEqual(['spring-v2.json']);
  requests = 0;
  await m.install(info(1)); // older version: nothing to do
  expect(requests).toBe(0);
});
test('low storage is reported before downloading', async () => {
  const { m } = await make();
  free = 1000;
  await expect(m.install(info(1))).rejects.toMatchObject({ code: 'storage' });
  expect(requests).toBe(0);
});
test('a file damaged later is dropped, not shown', async () => {
  const { m, repo } = await make();
  await m.install(info(1));
  fs.writeFileSync(path.join(dir, 'spring-v1.json'), '{broken');
  await m.load();
  expect(allPoems()).toHaveLength(builtInPoems.length);
  expect(await repo.downloads()).toEqual([]);
});
