import {
  AssistChip,
  Column,
  ElevatedCard,
  Icon,
  LinearProgressIndicator,
  Row,
  Switch,
  Text,
  TextButton,
  useMaterialColors,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, padding, paddingAll, weight } from '@expo/ui/jetpack-compose/modifiers';
import { useAtomValue, useSetAtom } from 'jotai';
import { useState } from 'react';

import { formatDuration } from '@/core/format';
import { pacUrl, proxyAddress } from '@/domain/proxy/proxy-settings';
import { isBusy, isRunning, isSwitchedOn, type RunningSession } from '@/domain/tethering/session';
import { describeFrequency, wifiJoinPayload } from '@/domain/wifi-direct/hotspot-config';
import { pendingActionAtom, startFailureAtom, toggleHotspotAtom, wifiDirect } from '@/state/tethering';
import { CopyRow } from '@/ui/components/rows';
import { useCopy, useNow } from '@/ui/hooks';
import { icons } from '@/ui/icons';
import { t } from '@/ui/strings';

import { JoinQr } from './join-qr';

/** The main switch plus everything a guest needs to connect. */
export function HotspotCard() {
  const session = useAtomValue(wifiDirect.sessionAtom);
  const pending = useAtomValue(pendingActionAtom);
  const failure = useAtomValue(startFailureAtom);
  const toggle = useSetAtom(toggleHotspotAtom);
  const colors = useMaterialColors();

  // A failed start reads as "off" once its notice no longer applies (dismissed or settings changed).
  const settled = session.status === 'failed' && !failure ? 'idle' : session.status;
  const status = pending === 'start' ? 'starting' : pending === 'stop' ? 'stopping' : settled;
  const on = pending === 'start' || (pending !== 'stop' && isSwitchedOn(session));
  const busy = pending !== null || isBusy(session);

  return (
    <ElevatedCard
      modifiers={[fillMaxWidth()]}
      colors={{ containerColor: on ? colors.primaryContainer : colors.surfaceContainerLow }}>
      <Column modifiers={[fillMaxWidth(), paddingAll(16)]} verticalArrangement={{ spacedBy: 12 }}>
        <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 16 }} modifiers={[fillMaxWidth()]}>
          <Icon source={icons.hotspot} size={36} tint={on ? colors.primary : colors.onSurfaceVariant} />
          <Column modifiers={[weight(1)]}>
            <Text style={{ typography: 'titleLarge' }}>{t.home.hotspotTitle}</Text>
            <Text style={{ typography: 'bodyMedium' }} color={colors.onSurfaceVariant}>
              {t.home.status[status]}
            </Text>
          </Column>
          <Switch value={on} enabled={!busy} onCheckedChange={toggle} />
        </Row>
        {busy ? <LinearProgressIndicator modifiers={[fillMaxWidth()]} /> : null}
        {isRunning(session) ? <RunningDetails session={session} /> : null}
      </Column>
    </ElevatedCard>
  );
}

function RunningDetails({ session }: { session: RunningSession }) {
  const colors = useMaterialColors();
  const copy = useCopy();
  const now = useNow(1000);
  const [qrVisible, setQrVisible] = useState(false);
  const { network, endpoint } = session;
  const frequency = describeFrequency(network.frequencyMhz);

  return (
    <Column verticalArrangement={{ spacedBy: 4 }} modifiers={[fillMaxWidth()]}>
      <CopyRow label={t.home.wifiName} value={network.name} onCopy={copy(t.home.wifiName)} />
      <CopyRow label={t.home.password} value={network.passphrase} onCopy={copy(t.home.password)} />
      <CopyRow label={t.home.proxy} value={proxyAddress(endpoint)} onCopy={copy(t.home.proxy)} />
      <CopyRow label={t.home.pac} value={pacUrl(endpoint)} onCopy={copy(t.home.pac)} />
      <Row horizontalArrangement={{ spacedBy: 8 }} verticalAlignment="center" modifiers={[padding(16, 0, 16, 0)]}>
        {frequency ? (
          <AssistChip onClick={() => {}}>
            <AssistChip.Label>
              <Text>{frequency}</Text>
            </AssistChip.Label>
          </AssistChip>
        ) : null}
        <AssistChip onClick={() => {}}>
          <AssistChip.Label>
            <Text>{`${t.home.uptime} ${formatDuration(now - session.startedAt)}`}</Text>
          </AssistChip.Label>
        </AssistChip>
      </Row>
      <TextButton onClick={() => setQrVisible((v) => !v)} modifiers={[padding(8, 0, 8, 0)]}>
        <Text>{qrVisible ? t.home.hideQr : t.home.showQr}</Text>
      </TextButton>
      {qrVisible ? (
        <Column horizontalAlignment="center" verticalArrangement={{ spacedBy: 8 }} modifiers={[fillMaxWidth()]}>
          <JoinQr payload={wifiJoinPayload(network.name, network.passphrase)} />
          <Text style={{ typography: 'bodySmall', textAlign: 'center' }} color={colors.onSurfaceVariant}>
            {t.home.qrHint}
          </Text>
        </Column>
      ) : null}
    </Column>
  );
}
