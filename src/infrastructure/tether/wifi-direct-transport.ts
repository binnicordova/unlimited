import { err, ok } from '@/core/result';
import { tetherError } from '@/domain/tethering/errors';
import type { TetherTransport } from '@/domain/tethering/ports';
import { IDLE_SESSION } from '@/domain/tethering/session';
import { EMPTY_STATS } from '@/domain/tethering/traffic';
import type { TetherNativeModule } from '@modules/tether';

import { toSession, toStats } from './mappers';

const noop = () => {};

/** Adapter: `TetherTransport<'wifiDirect'>` backed by the Kotlin `Tether` module. */
export const createWifiDirectTransport = (native: TetherNativeModule | null): TetherTransport<'wifiDirect'> => {
  const kind = 'wifiDirect' as const;
  let supported: boolean | undefined;

  return {
    kind,
    isSupported: () => (supported ??= native?.getCapabilities().wifiDirect ?? false),

    async start({ hotspot, proxy }) {
      if (!native) return err(tetherError('UNSUPPORTED', 'Wi-Fi Direct hosting is only available on Android.'));
      try {
        const state = await native.startWifiDirect({
          networkName: hotspot.networkName,
          passphrase: hotspot.passphrase,
          band: hotspot.band,
          proxyPort: proxy.port,
          idleTimeoutMinutes: proxy.idleTimeoutMinutes,
          ipPreference: proxy.ipPreference,
        });
        const session = toSession(state, kind);
        return session.status === 'failed' ? err(session.error) : ok(session);
      } catch (e) {
        return err(tetherError('UNKNOWN', e instanceof Error ? e.message : String(e)));
      }
    },

    async stop() {
      return native ? toSession(await native.stop(), kind) : IDLE_SESSION;
    },

    currentSession: () => (native ? toSession(native.getState(), kind) : IDLE_SESSION),

    currentStats: () => (native ? toStats(native.getStats()) : EMPTY_STATS),

    onSession(listener) {
      if (!native) return noop;
      const subscription = native.addListener('onStateChange', (state) => listener(toSession(state, kind)));
      return () => subscription.remove();
    },

    onStats(listener) {
      if (!native) return noop;
      const subscription = native.addListener('onStatsChange', (stats) => listener(toStats(stats)));
      return () => subscription.remove();
    },
  };
};
