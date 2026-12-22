import type { Lang, MascotId } from '../types';

export const C = {
  purple: '#8065D9', purpleDark: '#5B41B5', yellow: '#FFE5A8', peach: '#FFE8D9', mint: '#DDF7EA', sky: '#E1F1FF',
  pink: '#FBE1EE', lilac: '#E8E2FA', ink: '#25324B', soft: '#56627C', bg: '#FFFAF5', white: '#FFFFFF',
  line: '#EADFD3', green: '#1F8A5B', red: '#C0392B', gold: '#FFC83D',
} as const;

/** Bright colours for the children's screens, each with a darker edge. White text on them has at least 3:1 contrast at our sizes. */
export const V = {
  blue: '#2487DB', coral: '#E8553A', green: '#18A068', purple: '#8065D9', pink: '#E0478A', orange: '#E87200', teal: '#0B8C99', gold: '#FFC83D',
} as const;
const EDGE: Record<string, string> = {
  [V.blue]: '#1765AB', [V.coral]: '#B53C24', [V.green]: '#0F7049', [V.purple]: '#5B41B5', [V.pink]: '#AD2E66', [V.orange]: '#B85800', [V.teal]: '#076570',
};
const BRIGHT: Record<string, string> = {
  [C.sky]: V.blue, [C.yellow]: V.orange, [C.mint]: V.green, [C.peach]: V.coral, [C.pink]: V.pink, [C.lilac]: V.purple, '#D9D3F5': V.purple, [C.white]: V.teal,
};
/** Content files name soft colours; tiles show the bright version. */
export const bright = (soft: string) => { const face = BRIGHT[soft] ?? V.blue; return { face, edge: EDGE[face]! }; };
export const TILE_COLORS = [C.sky, C.peach, C.mint, C.lilac, C.yellow, C.pink, C.white] as const;

export const FONT = {
  display: { bn: 'BalooDa', en: 'Baloo', ar: 'BalooBhaijaan', hi: 'Baloo' },
  body: { bn: 'NotoBengali', en: 'Noto', ar: 'NotoNaskh', hi: 'NotoDevanagari' },
} as const;

/** Minimum touch size for small hands. */
export const TOUCH = 56;
export const R = { s: 14, m: 22, l: 30 } as const;

export const LANG_INFO: Record<Lang, { native: string; mascot: MascotId; color: string; deep: string; sample: string }> = {
  bn: { native: 'বাংলা', mascot: 'ellie', color: C.sky, deep: '#2F7DBE', sample: 'অ আ ক' },
  en: { native: 'English', mascot: 'leo', color: C.yellow, deep: '#A66A00', sample: 'A B C' },
  ar: { native: 'العربية', mascot: 'bobo', color: C.peach, deep: '#B4552D', sample: 'ا ب ت' },
  hi: { native: 'हिन्दी', mascot: 'mimi', color: C.pink, deep: '#B23A78', sample: 'अ आ क' },
};

export const AVATARS = ['🐘', '🦁', '🐻', '🐰', '🐼', '🦊', '🐯', '🐸', '🦄', '🐧'];
