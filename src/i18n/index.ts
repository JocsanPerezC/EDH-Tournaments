import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from '@/i18n/en';
import { es } from '@/i18n/es';
import { initialLanguage } from '@/i18n/initialLanguage';

export const supportedLanguages = ['es', 'en'] as const;

const resources = {
  es: { translation: es },
  en: { translation: en },
};

const startLanguage =
  typeof window === 'undefined'
    ? 'es'
    : initialLanguage({
        stored: localStorage.getItem('torneos-tcg.language'),
        pathname: window.location.pathname,
        browser: navigator.language,
        userAgent: navigator.userAgent,
      });

void i18n.use(initReactI18next).init({
  resources,
  lng: startLanguage,
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
});

// <html lang> sigue al idioma elegido: lo usan los lectores de pantalla y el traductor del navegador.
const syncDocumentLanguage = (language: string) => {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
};
syncDocumentLanguage(i18n.language);

i18n.on('languageChanged', (language) => {
  localStorage.setItem('torneos-tcg.language', language);
  syncDocumentLanguage(language);
});

export default i18n;
