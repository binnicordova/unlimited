import { describe, expect, it } from '@jest/globals';

import { en } from './en';
import { es } from './es';
import { resolveLanguage } from './language';

const keysOf = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([k, v]) => keysOf(v, `${prefix}${k}.`))
    : [prefix.slice(0, -1)];

describe('i18n', () => {
  it('follows the first supported system language, defaulting to English', () => {
    expect(resolveLanguage(['es'])).toBe('es');
    expect(resolveLanguage(['fr', 'es', 'en'])).toBe('es');
    expect(resolveLanguage(['de'])).toBe('en');
    expect(resolveLanguage([null])).toBe('en');
  });

  it('translates every key', () => {
    expect(keysOf(es).sort()).toEqual(keysOf(en).sort());
    expect(es.appName).toBe('Ilimitado');
    expect(es.home.devices(2)).toBe('2 dispositivos conectados');
  });
});
