import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { container } from '@/composition';
import { t } from '@/ui/strings';

import { useNotify } from './components/screen';

/** Current time, refreshed every `intervalMs` while `active`. */
export const useNow = (intervalMs = 1000, active = true): number => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);
  return now;
};

/** Increments whenever the app returns to the foreground (re-read system state). */
export const useForegroundTick = (): number => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setTick((n) => n + 1));
    return () => sub.remove();
  }, []);
  return tick;
};

/** Copies text and confirms with a snackbar. */
export const useCopy = () => {
  const notify = useNotify();
  return (label: string) => (value: string) => {
    void container.copy(value).then(() => notify(t.common.copied(label)));
  };
};
