import { useAtomValue } from 'jotai';
import { useEffect, useState } from 'react';

import { container } from '@/composition';
import { canSwitchToSystemHotspot } from '@/domain/tethering/session';
import { pendingActionAtom, wifiDirect } from '@/state/tethering';
import { Hint, NavRow, Section } from '@/ui/components/rows';
import { Screen } from '@/ui/components/screen';
import { icons } from '@/ui/icons';
import { t } from '@/ui/strings';

export default function VpnScreen() {
  const session = useAtomValue(wifiDirect.sessionAtom);
  const pending = useAtomValue(pendingActionAtom);
  const [active, setActive] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => container.system.onHotspotChange(setActive), []);

  if (pending !== null || !canSwitchToSystemHotspot(session.status)) {
    return (
      <Screen title={t.vpn.title} back>
        <Section>
          <NavRow icon={icons.hotspot} title={t.vpn.keep} subtitle={t.vpn.disconnect} />
          <Hint>{t.vpn.recover}</Hint>
        </Section>
      </Screen>
    );
  }

  const onPress = async () => {
    setError(null);
    try {
      await container.system.openHotspotSettings();
    } catch {
      setError(t.vpn.manual);
    }
  };

  return (
    <Screen title={t.vpn.title} back>
      <Section title={t.vpn.phone}>
        <Hint>{t.vpn.intro}</Hint>
        <NavRow icon={icons.settings} title={t.vpn.open} subtitle={t.vpn.enable} onPress={onPress} />
        {error ? <Hint>{error}</Hint> : null}
        {active !== null ? <Hint>{active ? t.vpn.on : t.vpn.off}</Hint> : null}
      </Section>
      <Section title={t.vpn.mac}>
        <NavRow icon={icons.wifi} title={t.vpn.join} subtitle={t.vpn.network} />
        <NavRow icon={icons.devices} title={t.vpn.connect} subtitle={t.vpn.verify} />
        <Hint>{t.vpn.recover}</Hint>
      </Section>
    </Screen>
  );
}
