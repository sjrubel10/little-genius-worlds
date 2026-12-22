import i18n, { type FormatterModule } from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import bn from './bn.json';
import en from './en.json';
import hi from './hi.json';
import { toDigits } from '../core/text';
import { LANGS, type Lang } from '../types';

// Every number put into a sentence is shown in that language's own digits (লেভেল ১, not লেভেল 1).
const digits: FormatterModule = {
  type: 'formatter',
  init: () => undefined,
  add: () => undefined,
  addCached: () => undefined,
  format: (value, _format, lng) => (typeof value === 'number' && LANGS.includes(lng as Lang) ? toDigits(value, lng as Lang) : value),
};

void i18n.use(initReactI18next).use(digits).init({
  resources: { bn: { translation: bn }, en: { translation: en }, ar: { translation: ar }, hi: { translation: hi } },
  lng: 'bn',
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false, alwaysFormat: true },
});

export default i18n;
