import { Icon, ListItem, Text, useMaterialColors } from '@expo/ui/jetpack-compose';
import { alpha } from '@expo/ui/jetpack-compose/modifiers';
import { useAtomValue } from 'jotai';

import { formatBytes, formatRate } from '@/core/format';
import { isRunning } from '@/domain/tethering/session';
import {
  type ConnectedClient,
  connectedDeviceCount,
  isOnline,
  sortClients,
} from '@/domain/tethering/traffic';
import { wifiDirect } from '@/state/tethering';
import { Hint, Section, Stat, StatRow } from '@/ui/components/rows';
import { useNow } from '@/ui/hooks';
import { deviceIcon } from '@/ui/icons';
import { t } from '@/ui/strings';

/** Live throughput and session totals. */
export function TrafficSection() {
  const session = useAtomValue(wifiDirect.sessionAtom);
  const stats = useAtomValue(wifiDirect.statsAtom);
  const rate = useAtomValue(wifiDirect.rateAtom);
  if (!isRunning(session)) return null;
  return (
    <Section title={t.home.traffic}>
      <StatRow>
        <Stat label={`↓ ${t.home.download}`} value={formatRate(rate.down)} />
        <Stat label={`↑ ${t.home.upload}`} value={formatRate(rate.up)} />
      </StatRow>
      <Hint>{`${t.home.sessionTotal}: ↓ ${formatBytes(stats.bytesDown)}  ↑ ${formatBytes(stats.bytesUp)}`}</Hint>
    </Section>
  );
}

/** Who is connected, what they are, and how much they used (the 5.x "Connected:" list, richer). */
export function DevicesSection() {
  const session = useAtomValue(wifiDirect.sessionAtom);
  const stats = useAtomValue(wifiDirect.statsAtom);
  const now = useNow(5000, isRunning(session));
  if (!isRunning(session)) return null;

  const clients = sortClients(stats.clients, now);
  const count = connectedDeviceCount(stats, now);
  // Android 15+ reports joined devices' IPs: those not seen by the proxy have not set it up yet.
  const knownAddresses = new Set(clients.map((c) => c.address));
  const silentJoined = stats.joinedDevices.filter((d) => d.address && !knownAddresses.has(d.address)).length;

  return (
    <Section title={t.home.devices(count)}>
      {clients.length === 0 && silentJoined === 0 ? <Hint>{t.home.noDevices}</Hint> : null}
      {clients.map((client) => (
        <ClientRow key={client.address} client={client} online={isOnline(client, now)} />
      ))}
      {silentJoined > 0 ? <Hint>{t.home.joinedNoTraffic(silentJoined)}</Hint> : null}
    </Section>
  );
}

function ClientRow({ client, online }: { client: ConnectedClient; online: boolean }) {
  const colors = useMaterialColors();
  const title = client.deviceName ?? t.deviceKinds[client.kind];
  return (
    <ListItem colors={{ containerColor: 'transparent' }} modifiers={online ? [] : [alpha(0.55)]}>
      <ListItem.LeadingContent>
        <Icon source={deviceIcon[client.kind]} tint={online ? colors.primary : colors.onSurfaceVariant} />
      </ListItem.LeadingContent>
      <ListItem.HeadlineContent>
        <Text>{title}</Text>
      </ListItem.HeadlineContent>
      <ListItem.SupportingContent>
        <Text>{`${client.address} · ↓ ${formatBytes(client.bytesDown)}  ↑ ${formatBytes(client.bytesUp)}`}</Text>
      </ListItem.SupportingContent>
      <ListItem.TrailingContent>
        <Text style={{ typography: 'labelMedium' }} color={colors.onSurfaceVariant}>
          {online ? `${client.activeConnections}` : '—'}
        </Text>
      </ListItem.TrailingContent>
    </ListItem>
  );
}
