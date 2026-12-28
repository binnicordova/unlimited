import { Column, Text, useMaterialColors } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, padding } from '@expo/ui/jetpack-compose/modifiers';
import { router } from 'expo-router';
import { useAtomValue } from 'jotai';
import { useState } from 'react';

import { DEFAULT_PROXY_SETTINGS, pacUrl } from '@/domain/proxy/proxy-settings';
import { isRunning } from '@/domain/tethering/session';
import { hotspotConfigAtom, proxySettingsAtom } from '@/state/settings';
import { wifiDirect } from '@/state/tethering';
import { CONNECT_GUIDES, type GuideContext } from '@/ui/connect-guides';
import { Hint, NavRow, Section } from '@/ui/components/rows';
import { Screen } from '@/ui/components/screen';
import { deviceIcon, icons } from '@/ui/icons';
import { t } from '@/ui/strings';

const WIFI_DIRECT_OWNER = '192.168.49.1';

export default function ConnectScreen() {
  const session = useAtomValue(wifiDirect.sessionAtom);
  const config = useAtomValue(hotspotConfigAtom);
  const proxy = useAtomValue(proxySettingsAtom);
  const [open, setOpen] = useState<string | null>(CONNECT_GUIDES[0].id);

  // Live values when running; otherwise what the next start will use.
  const context: GuideContext = isRunning(session)
    ? {
        networkName: session.network.name,
        passphrase: session.network.passphrase,
        proxyHost: session.endpoint.host,
        proxyPort: session.endpoint.port,
        pacUrl: pacUrl(session.endpoint),
      }
    : {
        networkName: config.networkName,
        passphrase: config.passphrase,
        proxyHost: WIFI_DIRECT_OWNER,
        proxyPort: proxy.port ?? DEFAULT_PROXY_SETTINGS.port,
        pacUrl: pacUrl({ host: WIFI_DIRECT_OWNER, port: proxy.port }),
      };

  return (
    <Screen title={t.connect.title} back>
      <Section>
        <Hint>{t.connect.intro}</Hint>
      </Section>
      <Section>
        {CONNECT_GUIDES.map((guide) => (
          <Column key={guide.id} modifiers={[fillMaxWidth()]}>
            <NavRow
              icon={deviceIcon[guide.kind]}
              title={t.guides[guide.id].title}
              onPress={() => setOpen((current) => (current === guide.id ? null : guide.id))}
              trailing={<Text>{open === guide.id ? '−' : '+'}</Text>}
            />
            {open === guide.id ? <Steps steps={t.guides[guide.id].steps(context)} /> : null}
          </Column>
        ))}
      </Section>
      <Section>
        <NavRow
          icon={icons.wifi}
          title={t.vpn.title}
          subtitle={t.connect.limitation}
          onPress={() => router.push('/vpn')}
        />
      </Section>
    </Screen>
  );
}

function Steps({ steps }: { steps: string[] }) {
  const colors = useMaterialColors();
  return (
    <Column verticalArrangement={{ spacedBy: 8 }} modifiers={[fillMaxWidth(), padding(56, 0, 16, 12)]}>
      {steps.map((step, index) => (
        <Text key={step} style={{ typography: 'bodyMedium' }} color={colors.onSurface}>
          {`${index + 1}. ${step}`}
        </Text>
      ))}
    </Column>
  );
}
