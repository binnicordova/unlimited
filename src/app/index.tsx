import { Icon, IconButton } from '@expo/ui/jetpack-compose';
import { router } from 'expo-router';
import { useAtomValue } from 'jotai';

import { container } from '@/composition';
import { formatBytes } from '@/core/format';
import { TRANSPORT_CATALOG } from '@/domain/tethering/transport';
import { usageAtom } from '@/state/settings';
import { Hint, NavRow, Section } from '@/ui/components/rows';
import { Screen } from '@/ui/components/screen';
import { UpdateNotice } from '@/ui/components/update-notice';
import { DevicesSection, TrafficSection } from '@/ui/hotspot/devices-section';
import { HotspotCard } from '@/ui/hotspot/hotspot-card';
import { ErrorNotice, StopNotice } from '@/ui/hotspot/notices';
import { HotspotRestartRow } from '@/ui/hotspot/restart-row';
import { icons, transportIcon } from '@/ui/icons';
import { t } from '@/ui/strings';

export default function HomeScreen() {
  const usage = useAtomValue(usageAtom);
  const upcoming = TRANSPORT_CATALOG.filter((item) => !container.registry.kinds().some((k) => k === item.kind));

  return (
    <Screen
      title={t.appName}
      actions={
        <>
          <IconButton onClick={() => router.push('/connect')}>
            <Icon source={icons.help} contentDescription={t.connect.title} />
          </IconButton>
          <IconButton onClick={() => router.push('/about')}>
            <Icon source={icons.info} contentDescription={t.about.title} />
          </IconButton>
        </>
      }>
      <ErrorNotice />
      <StopNotice />
      <UpdateNotice />
      <HotspotRestartRow />
      <HotspotCard />
      <TrafficSection />
      <DevicesSection />
      <Section>
        <NavRow
          icon={icons.wifi}
          title={t.vpn.title}
          subtitle={t.vpn.summary}
          onPress={() => router.push('/vpn')}
        />
        <NavRow
          icon={icons.settings}
          title={t.home.settingsRow}
          subtitle={t.home.settingsRowHint}
          onPress={() => router.push('/settings')}
        />
        <NavRow
          icon={icons.devices}
          title={t.home.connectRow}
          subtitle={t.home.connectRowHint}
          onPress={() => router.push('/connect')}
        />
      </Section>
      <Section title={t.home.comingNext}>
        {upcoming.map((item) => (
          <NavRow
            key={item.kind}
            icon={transportIcon[item.kind]}
            title={t.transports[item.kind].title}
            subtitle={`${t.transports[item.kind].summary} · ${t.home.planned(item.release)}`}
            enabled={false}
          />
        ))}
      </Section>
      {usage.sessions > 0 ? (
        <Hint>{t.home.lifetime(formatBytes(usage.bytesDown + usage.bytesUp), usage.sessions)}</Hint>
      ) : null}
    </Screen>
  );
}
