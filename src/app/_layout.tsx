import { useMaterialColors } from '@expo/ui/jetpack-compose';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'jotai';

import { useLanguageReload } from '@/ui/i18n/use-language-reload';
import { language } from '@/ui/strings';
import { BRAND_SEED } from '@/ui/theme';

export default function RootLayout() {
  const colors = useMaterialColors({ seedColor: BRAND_SEED });
  useLanguageReload(language);
  return (
    <Provider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </Provider>
  );
}
