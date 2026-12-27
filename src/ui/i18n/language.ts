import { getLocales } from 'expo-localization';

export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

const isLanguage = (code: string | null | undefined): code is Language => LANGUAGES.some((l) => l === code);

/** First supported language in the user's preference order (per-app language included); English otherwise. */
export const resolveLanguage = (preferred: readonly (string | null | undefined)[]): Language =>
  preferred.find(isLanguage) ?? 'en';

export const systemLanguage = (): Language => resolveLanguage(getLocales().map((l) => l.languageCode));
