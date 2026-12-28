import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useState } from 'react';

import { container } from '@/composition';
import { isBusy, isRunning } from '@/domain/tethering/session';
import { pendingActionAtom, stopHotspotAtom, wifiDirect } from '@/state/tethering';
import { Hint, NavRow, Section } from '@/ui/components/rows';
import { Screen } from '@/ui/components/screen';
import { icons } from '@/ui/icons';
import { t } from '@/ui/strings';

export default function VpnScreen() {
  const session = useAtomValue(wifiDirect.sessionAtom);
  const pending = useAtomValue(pendingActionAtom);
  const stop = useSetAtom(stopHotspotAtom);
  const [active, setActive] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = pending !== null || isBusy(session);
  const running = isRunning(session);

  useEffect(() => container.system.onHotspotChange(setActive), []);

  const onPress = async () => {
    setError(null);
    try {
      if (running) {
        await stop();
        if (isRunning(container.wifiDirect.currentSession())) setError(t.vpn.stopFailed);
      } else {
        await container.system.openHotspotSettings();
      }
    } catch {
      setError(running ? t.vpn.stopFailed : t.vpn.manual);
    }
  };

  return (
    <Screen title={t.vpn.title} back>
      <Section title={t.vpn.phone}>
        <Hint>{t.vpn.intro}</Hint>
        <NavRow
          icon={running ? icons.hotspot : icons.settings}
          title={running ? t.vpn.stop : t.vpn.open}
          subtitle={running ? t.vpn.disconnect : t.vpn.enable}
          enabled={!busy}
          onPress={onPress}
        />
        {error ? <Hint>{error}</Hint> : null}
        {active !== null ? <Hint>{active ? t.vpn.on : t.vpn.off}</Hint> : null}
      </Section>
      <Section title={t.vpn.mac}>
        <NavRow icon={icons.wifi} title={t.vpn.join} subtitle={t.vpn.network} />
        <NavRow icon={icons.devices} title={t.vpn.connect} subtitle={t.vpn.verify} />
      </Section>
    </Screen>
  );
}
