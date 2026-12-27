import { router } from 'expo-router';
import { useSetAtom } from 'jotai';
import { useEffect } from 'react';

import { startHotspotAtom } from '@/state/tethering';

/** Deep link `unlimited://start`: turns the hotspot on (home-screen shortcuts, automation apps). */
export default function StartLink() {
  const start = useSetAtom(startHotspotAtom);
  useEffect(() => {
    void start();
    router.replace('/');
  }, [start]);
  return null;
}
