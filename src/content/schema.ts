/** Zod schemas for content. The admin panel must validate against these before publishing a pack. */
import { z } from 'zod';

const lang = z.enum(['bn', 'en', 'ar', 'hi']);
const text = z.string().trim().min(1).max(2000);
const localized = z.object({ bn: text, en: text, ar: text, hi: text });
const age = z.number().int().min(1).max(10);
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const id = z.string().regex(/^[a-z0-9-]{1,64}$/);

export const poemSchema = z.object({
  id, language: lang, ageMin: age, ageMax: age, emoji: z.string().max(16), color: hex,
  title: text, lines: z.array(text).min(1).max(60),
});

const choice = z.object({ goto: z.number().int().min(0), emoji: z.string().max(16), label: localized });
export const storySchema = z.object({
  id, ageMin: age, ageMax: age, kind: z.enum(['moral', 'short', 'interactive']), emoji: z.string().max(16),
  title: localized,
  pages: z.array(z.object({
    scene: z.array(z.string().max(16)).min(1).max(6), sky: hex, text: localized,
    choices: z.array(choice).max(4).optional(), next: z.number().int().min(0).optional(),
  })).min(1).max(60),
  moral: localized,
  questions: z.array(z.object({ q: localized, o: z.array(text).min(2).max(5), a: z.number().int().min(0) })
    .refine((q) => q.a < q.o.length, 'answer index out of range')),
}).refine(
  (s) => s.pages.every((p) => [p.next, ...(p.choices ?? []).map((c) => c.goto)]
    .every((n) => n === undefined || n < s.pages.length)),
  'page link out of range',
);

export const packSchema = z.object({
  packId: id,
  version: z.number().int().min(1),
  license: text,
  poems: z.array(poemSchema).default([]),
  stories: z.array(storySchema).default([]),
});

export const packInfoSchema = z.object({
  id, version: z.number().int().min(1), title: localized,
  url: z.url({ protocol: /^https?$/ }),
  sizeBytes: z.number().int().min(1).max(200_000_000),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export type Poem = z.infer<typeof poemSchema>;
export type Story = z.infer<typeof storySchema>;
export type Pack = z.infer<typeof packSchema>;
export type PackInfo = z.infer<typeof packInfoSchema>;

export const nicknameSchema = z.string().trim().min(1).max(20);
export const childInputSchema = z.object({ nickname: nicknameSchema, age, avatar: z.string().min(1).max(16), learningLang: lang });
export type ChildInput = z.infer<typeof childInputSchema>;
export const pinSchema = z.string().regex(/^\d{4}$/);
