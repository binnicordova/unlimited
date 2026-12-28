import { Column, Text, useMaterialColors } from '@expo/ui/jetpack-compose';
import { clickable, fillMaxWidth, padding } from '@expo/ui/jetpack-compose/modifiers';
import { useAtomValue } from 'jotai';
import { useState } from 'react';
import { Linking } from 'react-native';

import { DEFAULT_PROXY_SETTINGS, pacUrl } from '@/domain/proxy/proxy-settings';
import { isRunning } from '@/domain/tethering/session';
import { hotspotConfigAtom, proxySettingsAtom } from '@/state/settings';
import { wifiDirect } from '@/state/tethering';
import { CONNECT_GUIDES, PROXYBRIDGE_DOWNLOAD, type GuideContext, type GuideId } from '@/ui/connect-guides';
import { Hint, NavRow, Section } from '@/ui/components/rows';
import { Screen } from '@/ui/components/screen';
import { deviceIcon } from '@/ui/icons';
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
            {open === guide.id ? <Steps id={guide.id} context={context} /> : null}
          </Column>
        ))}
      </Section>
    </Screen>
  );
}

function Steps({ id, context }: { id: GuideId; context: GuideContext }) {
  const colors = useMaterialColors();
  const guide = t.guides[id];
  const bridge = guide.proxyBridge;
  return (
    <Column verticalArrangement={{ spacedBy: 8 }} modifiers={[fillMaxWidth(), padding(56, 0, 16, 12)]}>
      <Text style={{ typography: 'titleSmall' }} color={colors.primary}>{t.connect.basic}</Text>
      {guide.steps(context).map((step) => (
        <Text key={step} style={{ typography: 'bodyMedium' }} color={colors.onSurface}>
          {`• ${step}`}
        </Text>
      ))}
      {bridge ? (
        <>
          <Text style={{ typography: 'titleSmall' }} color={colors.primary}>{t.connect.optional}</Text>
          <Text style={{ typography: 'bodyMedium' }}>{t.connect.when}</Text>
          <Text style={{ typography: 'bodyMedium' }}>{bridge.install}</Text>
          <Text color={colors.primary} modifiers={[clickable(() => void Linking.openURL(PROXYBRIDGE_DOWNLOAD))]}>
            {PROXYBRIDGE_DOWNLOAD}
          </Text>
          <Text style={{ typography: 'bodyMedium' }}>{t.connect.socks(context)}</Text>
          <Text style={{ typography: 'bodyMedium' }}>{bridge.rule}</Text>
        </>
      ) : (
        <Text style={{ typography: 'bodySmall' }} color={colors.onSurfaceVariant}>{t.connect.basicOnly}</Text>
      )}
    </Column>
  );
}
