import { Text } from '@expo/ui/jetpack-compose';
import { padding } from '@expo/ui/jetpack-compose/modifiers';
import { useAtomValue } from 'jotai';
import { Linking } from 'react-native';

import { container } from '@/composition';
import { APP_INFO } from '@/core/app-info';
import { formatBytes, formatDuration } from '@/core/format';
import { TRANSPORT_CATALOG } from '@/domain/tethering/transport';
import { usageAtom } from '@/state/settings';
import { Hint, NavRow, Section, Stat, StatRow } from '@/ui/components/rows';
import { Screen } from '@/ui/components/screen';
import { icons, transportIcon } from '@/ui/icons';
import { t } from '@/ui/strings';

export default function AboutScreen() {
  const usage = useAtomValue(usageAtom);
  const shipped = new Set<string>(container.registry.kinds());
  return (
    <Screen title={t.about.title} back>
      <Section>
        <Text style={{ typography: 'headlineSmall' }} modifiers={[padding(16, 12, 16, 0)]}>
          {`${t.appName} ${APP_INFO.version}`}
        </Text>
        <Hint>{t.about.privacy}</Hint>
        <StatRow>
          <Stat label={t.about.shared} value={formatBytes(usage.bytesDown + usage.bytesUp)} />
          <Stat label={t.about.sessions} value={String(usage.sessions)} />
          <Stat label={t.about.time} value={formatDuration(usage.sharedMs)} />
        </StatRow>
      </Section>
      <Section title={t.about.roadmap}>
        {TRANSPORT_CATALOG.map((item) => (
          <NavRow
            key={item.kind}
            icon={transportIcon[item.kind]}
            title={`${item.release} · ${t.transports[item.kind].title}`}
            subtitle={
              shipped.has(item.kind)
                ? `${t.transports[item.kind].summary} · ${t.about.available}`
                : t.transports[item.kind].summary
            }
            enabled={shipped.has(item.kind)}
          />
        ))}
      </Section>
      <Section>
        <NavRow
          icon={icons.info}
          title={t.about.source}
          subtitle={APP_INFO.repositoryUrl}
          onPress={() => void Linking.openURL(APP_INFO.repositoryUrl)}
        />
      </Section>
    </Screen>
  );
}
