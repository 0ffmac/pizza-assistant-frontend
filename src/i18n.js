// src/i18n.js
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Import your translation files
import enTranslation from './locales/en/translation.json';
import esTranslation from './locales/es/translation.json';

i18n
    // detect user language
    // learn more: https://github.com/i18next/i18next-browser-languageDetector
    .use(LanguageDetector)
    // pass the i18n instance to react-i18next.
    .use(initReactI18next)
    // init i18next
    // for all options read: https://www.i18next.com/overview/configuration-options
    .init({
        debug: true, // Set to false in production
        fallbackLng: 'en', // Default language if detection fails or a key is missing
        interpolation: {
            escapeValue: false, // React already protects from XSS
        },
        resources: {
            en: {
                translation: enTranslation,
            },
            es: {
                translation: esTranslation,
            },
        },
        // The default namespace, can be omitted if you only have one.
        ns: ['translation'],
        defaultNS: 'translation',
        react: {
            useSuspense: false // Set to true if you are using React.Suspense
        }
    });

export default i18n;