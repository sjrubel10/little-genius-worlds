import { create } from 'zustand';
import type { ChildInput } from '../content/schema';
import { isTimeUp } from '../core/rules';
import { getRepo, openRepository } from '../database';
import i18n from '../localization';
import { audioPrefs, hush, initAudio, onVoiceMissing, play } from '../services/audio';
import { DownloadManager } from '../services/downloads/manager';
import { packFiles } from '../services/downloads/files';
import { cloudConfigured, gatewayFor, logoutParent, watchParent } from '../services/firebase';
import { pin } from '../services/storage/pin';
import { SyncEngine } from '../services/sync/engine';
import { LANGS, type Child, type Lang } from '../types';

export interface Today { seconds: number; bonus: number; activities: number }
type Celebration = { stars: number; badges: string[]; key: number } | null;

interface AppState {
  status: 'loading' | 'ready' | 'error';
  uiLang: Lang;
  languageChosen: boolean;
  parentReady: boolean;
  children: Child[];
  child: Child | null;
  stars: number;
  today: Today;
  limitMinutes: number;
  effects: boolean;
  voice: boolean;
  reduceMotion: boolean;
  voiceMissing: Lang | null;
  gateOpen: boolean;
  cloudUser: { uid: string; email: string | null } | null;
  sync: 'idle' | 'busy' | 'done' | 'failed';
  celebration: Celebration;

  boot(): Promise<void>;
  setUiLang(l: Lang): Promise<void>;
  setPref(key: 'effects' | 'voice' | 'reduceMotion', on: boolean): Promise<void>;
  finishParentSetup(newPin: string): Promise<void>;
  saveChild(input: ChildInput, id?: string): Promise<Child>;
  selectChild(id: string | null): Promise<void>;
  setLearningLang(l: Lang): Promise<void>;
  removeChild(id: string): Promise<void>;
  eraseAll(): Promise<void>;
  refresh(): Promise<void>;
  finishLesson(lessonId: string, r: { score: number; seconds: number; position?: number; completed?: boolean }): Promise<void>;
  finishGame(gameId: string, level: number, score: number, seconds: number): Promise<void>;
  tick(seconds: number): Promise<void>;
  runSync(): Promise<void>;
}

let engine: { uid: string; sync: SyncEngine } | null = null;
let manager: DownloadManager | null = null;
export const downloads = () => (manager ??= new DownloadManager(getRepo(), packFiles));

export const useApp = create<AppState>((set, get) => {
  const loadChildren = async (preferred?: string | null) => {
    const repo = getRepo();
    const children = await repo.children();
    const id = preferred === undefined ? (get().child?.id ?? (await repo.setting('activeChild'))) : preferred;
    set({ children, child: children.find((c) => c.id === id) ?? null });
    await get().refresh();
  };
  const reward = (r: { stars: number; badges: string[] }) => {
    if (r.stars || r.badges.length) set({ celebration: { ...r, key: Date.now() } });
    play('win');
  };

  return {
    status: 'loading', uiLang: 'bn', languageChosen: false, parentReady: false, children: [], child: null, stars: 0,
    today: { seconds: 0, bonus: 0, activities: 0 }, limitMinutes: 0, effects: true, voice: true, reduceMotion: false,
    voiceMissing: null, gateOpen: false, cloudUser: null, sync: 'idle', celebration: null,

    async boot() {
      set({ status: 'loading' });
      try {
        const repo = await openRepository();
        const lang = await repo.setting('uiLang');
        const uiLang = LANGS.find((l) => l === lang) ?? 'bn';
        const [effects, voice, motion] = [await repo.setting('effects'), await repo.setting('voice'), await repo.setting('reduceMotion')];
        Object.assign(audioPrefs, { effects: effects !== '0', voice: voice !== '0' });
        await i18n.changeLanguage(uiLang);
        set({
          uiLang, languageChosen: lang !== null, effects: effects !== '0', voice: voice !== '0', reduceMotion: motion === '1',
          parentReady: (await pin.exists()) && (await repo.setting('consent')) !== null,
        });
        await loadChildren();
        initAudio();
        onVoiceMissing((voiceMissing) => set({ voiceMissing }));
        // Not needed for the first screen, and a damaged pack must not stop the app from opening.
        downloads().load().catch(() => undefined);
        set({ status: 'ready' });
        watchParent((cloudUser) => {
          set({ cloudUser });
          if (cloudUser) void get().runSync();
        });
      } catch (e) {
        console.error('Startup failed', e);
        set({ status: 'error' });
      }
    },

    async setUiLang(uiLang) {
      await i18n.changeLanguage(uiLang);
      set({ uiLang, languageChosen: true });
      await getRepo().setSetting('uiLang', uiLang);
    },
    async setPref(key, on) {
      if (key !== 'reduceMotion') audioPrefs[key] = on;
      if (key === 'voice' && !on) hush();
      set({ [key]: on } as Pick<AppState, typeof key>);
      await getRepo().setSetting(key, on ? '1' : '0');
    },
    async finishParentSetup(newPin) {
      await pin.save(newPin);
      await getRepo().setSetting('consent', JSON.stringify({ version: 1, at: Date.now() }));
      set({ parentReady: true });
    },

    async saveChild(input, id) {
      const repo = getRepo();
      if (id) await repo.updateChild(id, input);
      const childId = id ?? (await repo.createChild(input)).id;
      await loadChildren();
      void get().runSync();
      return get().children.find((c) => c.id === childId)!;
    },
    async selectChild(id) {
      await getRepo().setSetting('activeChild', id ?? '');
      await loadChildren(id);
    },
    async setLearningLang(learningLang) {
      const { child } = get();
      if (!child || child.learningLang === learningLang) return;
      const { nickname, age, avatar } = child;
      await get().saveChild({ nickname, age, avatar, learningLang }, child.id);
    },
    async removeChild(id) {
      await getRepo().deleteChild(id);
      await loadChildren();
      void get().runSync();
    },
    async eraseAll() {
      hush();
      // Signed out first, otherwise the next sync would bring the erased data back.
      if (get().cloudUser) await logoutParent();
      engine = null;
      await getRepo().eraseEverything();
      await pin.clear();
      await downloads().load();
      set({ children: [], child: null, parentReady: false, languageChosen: false, gateOpen: false, stars: 0, limitMinutes: 0 });
    },

    async refresh() {
      const { child } = get();
      if (!child) return set({ stars: 0, today: { seconds: 0, bonus: 0, activities: 0 }, limitMinutes: 0 });
      const repo = getRepo();
      const [rewards, today, limit] = [await repo.rewards(child.id), await repo.today(child.id), await repo.setting('limit', child.id)];
      if (get().child?.id !== child.id) return;
      set({ stars: rewards.reduce((s, r) => s + (r.type === 'star' ? r.points : 0), 0), today, limitMinutes: Number(limit ?? 0) });
    },
    async finishLesson(lessonId, r) {
      const { child } = get();
      if (!child) return;
      const completed = r.completed ?? true;
      const won = await getRepo().recordLesson(child.id, lessonId, { ...r, completed });
      await get().refresh();
      if (completed) reward(won);
      void get().runSync();
    },
    async finishGame(gameId, level, score, seconds) {
      const { child } = get();
      if (!child) return;
      const won = await getRepo().recordGame(child.id, gameId, level, score, seconds);
      await get().refresh();
      reward(won);
      void get().runSync();
    },
    async tick(seconds) {
      const { child } = get();
      if (!child) return;
      await getRepo().addUsage(child.id, seconds);
      const today = await getRepo().today(child.id);
      if (get().child?.id === child.id) set({ today });
    },

    async runSync() {
      const { cloudUser } = get();
      if (!cloudConfigured || !cloudUser) return;
      const repo = getRepo();
      if (engine?.uid !== cloudUser.uid) {
        // Another account than last time: start from its beginning and offer it all local data.
        if ((await repo.setting('syncUser')) !== cloudUser.uid) {
          await repo.setSetting('syncCursor', '0');
          await repo.enqueueAll();
          await repo.setSetting('syncUser', cloudUser.uid);
        }
        engine = { uid: cloudUser.uid, sync: new SyncEngine(repo, gatewayFor(cloudUser.uid)) };
      }
      set({ sync: 'busy' });
      try {
        const r = await engine.sync.sync();
        set({ sync: r.failed ? 'failed' : 'done' });
        if (r.pulled) await loadChildren();
      } catch {
        set({ sync: 'failed' });
      }
    },
  };
});

export const useTimeUp = () => useApp((s) => s.child !== null && isTimeUp(s.today.seconds, s.limitMinutes, s.today.bonus));
/** The language being learned; it is independent of the interface language. */
export const useLearningLang = (): Lang => useApp((s) => s.child?.learningLang ?? s.uiLang);

// Development builds only: lets the browser tests pass screen time without waiting for it.
if (__DEV__) (globalThis as { __tick?: (seconds: number) => void }).__tick = (seconds) => void useApp.getState().tick(seconds);
