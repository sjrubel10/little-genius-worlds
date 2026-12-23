// Made by scripts/voices/build.mjs. Do not edit.
import type { Lang } from '../../types';
import bn from './voices/bn';
import en from './voices/en';
import ar from './voices/ar';
import hi from './voices/hi';

export const voices: Partial<Record<Lang, Record<string, number>>> = { bn, en, ar, hi };
