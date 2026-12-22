/** Shared models. Nothing in here may import React Native: the PWA and admin panel reuse it. */
export const LANGS = ['bn', 'en', 'ar', 'hi'] as const;
export type Lang = (typeof LANGS)[number];
export type Localized = Record<Lang, string>;

/** Learning stage derived from age: 1–2, 3–4, 5–6, 7–8, 9–10. */
export type Level = 1 | 2 | 3 | 4 | 5;

export type MascotId = 'ellie' | 'leo' | 'bobo' | 'mimi';
export type MascotState =
  | 'idle' | 'happy' | 'sad' | 'talking' | 'dancing' | 'celebrating' | 'thinking' | 'encouraging';

export interface Child {
  id: string;
  parentId: string;
  nickname: string;
  age: number;
  avatar: string;
  learningLang: Lang;
  createdAt: number;
  updatedAt: number;
}

export type CompletionStatus = 'in_progress' | 'completed';

export interface Progress {
  id: string;
  childId: string;
  lessonId: string;
  status: CompletionStatus;
  score: number;
  timeSpent: number;
  lastPosition: number;
  updatedAt: number;
}

export interface GameResult {
  id: string;
  childId: string;
  gameId: string;
  level: number;
  score: number;
  duration: number;
  completedAt: number;
}

export type RewardType = 'star' | 'badge' | 'certificate';
export interface Reward {
  id: string;
  childId: string;
  type: RewardType;
  name: string;
  points: number;
  earnedAt: number;
}

export type LessonType =
  | 'alphabet' | 'numbers' | 'vocabulary' | 'sentence' | 'listening' | 'quiz' | 'math'
  | 'writing' | 'poem' | 'story' | 'drawing' | 'composition';

export interface Lesson {
  id: string;
  lang: Lang | null;
  ageMin: number;
  ageMax: number;
  title: string;
  type: LessonType;
  difficulty: number;
}

export type Point = [number, number];
