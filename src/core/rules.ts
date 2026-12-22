/** Rewards, screen-time and conflict-resolution rules. */
import type { Child, Progress, Reward } from '../types';

export const DAILY_GOAL = 3;

/** A level needs a little more each time; there is no way to lose one. */
export function levelFromStars(stars: number) {
  let level = 1;
  let need = 10;
  let rest = stars;
  while (rest >= need) {
    rest -= need;
    level++;
    need += 5;
  }
  return { level, into: rest, need };
}

export interface LearningStats { completed: number; byType: Partial<Record<string, number>>; games: number; stars: number }

export const BADGES: { id: string; emoji: string; certificate?: boolean; earned: (s: LearningStats) => boolean }[] = [
  { id: 'first-step', emoji: '👣', earned: (s) => s.completed + s.games >= 1 },
  { id: 'letter-explorer', emoji: '🔤', certificate: true, earned: (s) => (s.byType.alphabet ?? 0) >= 1 },
  { id: 'number-friend', emoji: '🔢', certificate: true, earned: (s) => (s.byType.numbers ?? 0) + (s.byType.math ?? 0) >= 3 },
  { id: 'little-writer', emoji: '✍️', earned: (s) => (s.byType.writing ?? 0) >= 3 },
  { id: 'story-lover', emoji: '📚', earned: (s) => (s.byType.story ?? 0) + (s.byType.poem ?? 0) >= 3 },
  { id: 'game-hero', emoji: '🎮', earned: (s) => s.games >= 5 },
  { id: 'young-artist', emoji: '🎨', earned: (s) => (s.byType.drawing ?? 0) >= 1 },
  { id: 'genius', emoji: '🏆', certificate: true, earned: (s) => s.stars >= 60 },
];

/** Rewards get predictable ids, so replaying a lesson or syncing twice can never pay out twice. */
export const rewardId = (childId: string, type: Reward['type'], source: string) => `${childId}:${type}:${source}`;
export const progressId = (childId: string, lessonId: string) => `${childId}:${lessonId}`;

/** Local day key, e.g. 2026-12-21. */
export function dayKey(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const isTimeUp = (usedSeconds: number, limitMinutes: number, bonusMinutes: number) =>
  limitMinutes > 0 && usedSeconds >= (limitMinutes + bonusMinutes) * 60;

// ---- Conflict resolution. Every merge is commutative and idempotent. ----

/** Achievements only grow; position and time follow the most recent device. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const newer = pickNewer(a, b);
  return {
    ...newer,
    status: a.status === 'completed' || b.status === 'completed' ? 'completed' : 'in_progress',
    score: Math.max(a.score, b.score),
    timeSpent: Math.max(a.timeSpent, b.timeSpent),
  };
}

export const mergeChild = (a: Child, b: Child): Child => ({ ...pickNewer(a, b), createdAt: Math.min(a.createdAt, b.createdAt) });

export const mergeReward = (a: Reward, b: Reward): Reward => ({
  ...a, points: Math.max(a.points, b.points), earnedAt: Math.min(a.earnedAt, b.earnedAt),
});

function pickNewer<T extends { updatedAt: number }>(a: T, b: T): T {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b; // same answer on every device
}

export const backoffMs = (attempts: number) => Math.min(60 * 60_000, 5_000 * 2 ** Math.min(attempts, 12));
