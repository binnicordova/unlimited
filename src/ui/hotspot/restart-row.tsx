import { useAtomValue, useSetAtom } from 'jotai';

import { needsRestartAtom, pendingActionAtom, startHotspotAtom } from '@/state/tethering';
import { ActionCard } from '@/ui/components/action-card';
import { t } from '@/ui/strings';

/** Shown when settings changed while the hotspot runs: one tap restarts with the new values. */
export function HotspotRestartRow() {
  const needsRestart = useAtomValue(needsRestartAtom);
  const pending = useAtomValue(pendingActionAtom);
  const restart = useSetAtom(startHotspotAtom);
  if (!needsRestart) return null;
  return (
    <ActionCard
      message={t.home.settingsChanged}
      actionLabel={t.home.restart}
      enabled={pending === null}
      onAction={() => void restart()}
    />
  );
}
