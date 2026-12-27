import { Card, Column, Icon, Row, Text, TextButton, useMaterialColors } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, paddingAll, weight } from '@expo/ui/jetpack-compose/modifiers';
import { router } from 'expo-router';
import { useAtomValue, useSetAtom } from 'jotai';
import { useState } from 'react';

import { container } from '@/composition';
import { remedyFor, type Remedy, type TetherError } from '@/domain/tethering/errors';
import { dismissFailureAtom, startFailureAtom, startHotspotAtom, wifiDirect } from '@/state/tethering';
import { useNow } from '@/ui/hooks';
import { icons } from '@/ui/icons';
import { t } from '@/ui/strings';

/** Start failures (from the use case or the native session) with one remedy button. */
export function ErrorNotice() {
  const failure = useAtomValue(startFailureAtom);
  const dismiss = useSetAtom(dismissFailureAtom);
  const start = useSetAtom(startHotspotAtom);

  const error: TetherError | null = failure?.type === 'tether' ? failure.error : null;
  if (failure?.type === 'invalidConfig') {
    return (
      <Notice
        tone="error"
        title={t.errors.title.UNKNOWN}
        message={t.errors.invalidConfig}
        action={{ label: t.errors.openSettings, onPress: () => router.push('/settings') }}
        onDismiss={dismiss}
      />
    );
  }
  if (!error) return null;

  const remedies: Record<Remedy, () => void> = {
    grantPermission: () => void start(),
    enableWifi: () => void container.system.openWifiPanel(),
    stopOtherHotspot: () => void start(),
    changePort: () => router.push('/settings'),
    retry: () => void start(),
    none: dismiss,
  };
  const remedy = remedyFor(error.code);
  return (
    <Notice
      tone="error"
      title={t.errors.title[error.code]}
      message={t.errors.message[error.code]}
      action={{ label: t.errors.remedy[remedy], onPress: remedies[remedy] }}
      onDismiss={dismiss}
    />
  );
}

/** Explains why the hotspot stopped by itself (idle timer, Wi-Fi off, killed by Android). */
export function StopNotice() {
  const session = useAtomValue(wifiDirect.sessionAtom);
  const [dismissedAt, setDismissedAt] = useState(0);
  const now = useNow(60_000);
  const last = session.status === 'idle' ? session.lastSession : null;
  if (!last || last.reason === 'user' || last.endedAt <= dismissedAt) return null;
  // Only surface recent stops; an old summary is history, not news.
  if (now - last.endedAt > 6 * 60 * 60 * 1000) return null;
  const action =
    last.reason === 'system'
      ? { label: t.settings.battery, onPress: () => void container.system.openBatteryOptimization() }
      : undefined;
  return (
    <Notice
      tone="info"
      title={t.home.hotspotTitle}
      message={t.home.stopped[last.reason]}
      action={action}
      onDismiss={() => setDismissedAt(last.endedAt)}
    />
  );
}

type NoticeProps = {
  tone: 'error' | 'info';
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
  onDismiss: () => void;
};

function Notice({ tone, title, message, action, onDismiss }: NoticeProps) {
  const colors = useMaterialColors();
  const container = tone === 'error' ? colors.errorContainer : colors.secondaryContainer;
  const content = tone === 'error' ? colors.onErrorContainer : colors.onSecondaryContainer;
  return (
    <Card modifiers={[fillMaxWidth()]} colors={{ containerColor: container, contentColor: content }}>
      <Column modifiers={[fillMaxWidth(), paddingAll(16)]} verticalArrangement={{ spacedBy: 4 }}>
        <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 12 }}>
          <Icon source={tone === 'error' ? icons.error : icons.info} tint={content} />
          <Text style={{ typography: 'titleMedium' }} color={content} modifiers={[weight(1)]}>
            {title}
          </Text>
        </Row>
        {message ? (
          <Text style={{ typography: 'bodyMedium' }} color={content}>
            {message}
          </Text>
        ) : null}
        <Row horizontalArrangement="end" modifiers={[fillMaxWidth()]}>
          <TextButton onClick={onDismiss}>
            <Text color={content}>{t.errors.remedy.none}</Text>
          </TextButton>
          {action ? (
            <TextButton onClick={action.onPress}>
              <Text color={content}>{action.label}</Text>
            </TextButton>
          ) : null}
        </Row>
      </Column>
    </Card>
  );
}
