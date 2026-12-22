import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import bn from './bn.json';
import en from './en.json';
import hi from './hi.json';

void i18n.use(initReactI18next).init({
  resources: { bn: { translation: bn }, en: { translation: en }, ar: { translation: ar }, hi: { translation: hi } },
  lng: 'bn',
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
});

export default i18n;
