import { router } from 'expo-router';
import { useSetAtom } from 'jotai';
import { useEffect } from 'react';

import { stopHotspotAtom } from '@/state/tethering';

/** Deep link `unlimited://stop`: turns the hotspot off. */
export default function StopLink() {
  const stop = useSetAtom(stopHotspotAtom);
  useEffect(() => {
    void stop();
    router.replace('/');
  }, [stop]);
  return null;
}
