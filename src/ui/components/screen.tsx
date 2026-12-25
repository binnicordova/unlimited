import {
  Box,
  Column,
  Host,
  Icon,
  IconButton,
  SnackbarHost,
  type SnackbarHostRef,
  Text,
  TopAppBar,
  useMaterialColors,
} from '@expo/ui/jetpack-compose';
import { background, fillMaxSize, fillMaxWidth, padding, verticalScroll, weight } from '@expo/ui/jetpack-compose/modifiers';
import { router } from 'expo-router';
import { createContext, type ReactNode, use, useRef } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { icons } from '@/ui/icons';
import { t } from '@/ui/strings';
import { BRAND_SEED } from '@/ui/theme';

type Notify = (message: string) => void;

const NotifyContext = createContext<Notify>(() => {});

/** Shows a short snackbar on the current screen. */
export const useNotify = () => use(NotifyContext);

type Props = {
  title: string;
  back?: boolean;
  actions?: ReactNode;
  children: ReactNode;
};

/** One Compose host per screen: top app bar, scrolling content, snackbar. */
export function Screen({ title, back = false, actions, children }: Props) {
  const insets = useSafeAreaInsets();
  const colors = useMaterialColors({ seedColor: BRAND_SEED });
  const snackbar = useRef<SnackbarHostRef>(null);
  const notify: Notify = (message) => {
    void snackbar.current?.showSnackbar({ message, duration: 'short' });
  };

  return (
    <NotifyContext value={notify}>
      <Host style={{ flex: 1 }} seedColor={BRAND_SEED}>
        <Box modifiers={[fillMaxSize(), background(colors.background)]} contentAlignment="bottomCenter">
          <Column modifiers={[fillMaxSize()]}>
            <TopAppBar colors={{ containerColor: colors.background }}>
              <TopAppBar.Title>
                <Text>{title}</Text>
              </TopAppBar.Title>
              {back ? (
                <TopAppBar.NavigationIcon>
                  <IconButton onClick={() => router.back()}>
                    <Icon source={icons.arrowBack} contentDescription={t.common.back} />
                  </IconButton>
                </TopAppBar.NavigationIcon>
              ) : null}
              {actions ? <TopAppBar.Actions>{actions}</TopAppBar.Actions> : null}
            </TopAppBar>
            <Column
              verticalArrangement={{ spacedBy: 16 }}
              modifiers={[fillMaxWidth(), weight(1), verticalScroll(), padding(16, 4, 16, 24 + insets.bottom)]}>
              {children}
            </Column>
          </Column>
          <SnackbarHost ref={snackbar} modifiers={[padding(0, 0, 0, insets.bottom)]} />
        </Box>
      </Host>
    </NotifyContext>
  );
}
