import * as Updates from 'expo-updates';

import { ActionCard } from '@/ui/components/action-card';
import { t } from '@/ui/strings';

/** Over-the-air update downloaded in the background: offer a one-tap restart into it. */
export function UpdateNotice() {
  const { isUpdatePending } = Updates.useUpdates();
  if (!Updates.isEnabled || !isUpdatePending) return null;
  return <ActionCard message={t.home.updateReady} actionLabel={t.home.updateRestart} onAction={() => void Updates.reloadAsync()} />;
}
