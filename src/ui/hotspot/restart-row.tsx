import { Card, FilledTonalButton, Row, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, paddingAll, weight } from '@expo/ui/jetpack-compose/modifiers';
import { useAtomValue, useSetAtom } from 'jotai';

import { needsRestartAtom, pendingActionAtom, startHotspotAtom } from '@/state/tethering';
import { t } from '@/ui/strings';

/** Shown when settings changed while the hotspot runs: one tap restarts with the new values. */
export function HotspotRestartRow() {
  const needsRestart = useAtomValue(needsRestartAtom);
  const pending = useAtomValue(pendingActionAtom);
  const restart = useSetAtom(startHotspotAtom);
  if (!needsRestart) return null;
  return (
    <Card modifiers={[fillMaxWidth()]}>
      <Row verticalAlignment="center" modifiers={[fillMaxWidth(), paddingAll(16)]}>
        <Text style={{ typography: 'bodyMedium' }} modifiers={[weight(1)]}>
          {t.home.settingsChanged}
        </Text>
        <FilledTonalButton enabled={pending === null} onClick={() => void restart()}>
          <Text>{t.home.restart}</Text>
        </FilledTonalButton>
      </Row>
    </Card>
  );
}
