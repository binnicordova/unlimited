import { en, type Strings } from './i18n/en';
import { es } from './i18n/es';
import { type Language, systemLanguage } from './i18n/language';

const DICTIONARIES: Record<Language, Strings> = { en, es };

/** The language the UI was rendered in: the system (or per-app) language at launch. */
export const language: Language = systemLanguage();

/** All user-facing copy, in the system language (English and Spanish today). */
export const t: Strings = DICTIONARIES[language];
