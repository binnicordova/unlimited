import { reloadAppAsync } from 'expo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { systemLanguage } from './language';

/**
 * Copy is resolved once at launch. Android keeps the app alive when the user switches the
 * system (or per-app) language, so re-render in the new language when the app comes back.
 */
export const useLanguageReload = (current: string) => {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && systemLanguage() !== current) void reloadAppAsync('language changed');
    });
    return () => sub.remove();
  }, [current]);
};
