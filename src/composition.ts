import Tether from '@modules/tether';

import {
  makeStartTethering,
  makeStopTethering,
  type StartTethering,
  type StopTethering,
} from '@/application/tethering';
import type { RandomSource } from '@/core/brand';
import type { TetherTransport, TransportRegistry } from '@/domain/tethering/ports';
import { createAndroidPermissionGateway } from '@/infrastructure/platform/android-permissions';
import {
  copyToClipboard,
  createSystemSettings,
  cryptoRandom,
  deviceLabel,
  type SystemSettings,
} from '@/infrastructure/platform/device';
import { createTransportRegistry } from '@/infrastructure/tether/transport-registry';
import { createWifiDirectTransport } from '@/infrastructure/tether/wifi-direct-transport';

export type Container = {
  registry: TransportRegistry;
  wifiDirect: TetherTransport<'wifiDirect'>;
  startTethering: StartTethering;
  stopTethering: StopTethering;
  system: SystemSettings;
  copy: (text: string) => Promise<void>;
  random: RandomSource;
  deviceLabel: string;
};

/** Composition root: the only place that knows concrete adapters. */
const createContainer = (): Container => {
  const wifiDirect = createWifiDirectTransport(Tether);
  const registry = createTransportRegistry({ wifiDirect });
  const permissions = createAndroidPermissionGateway();
  return {
    registry,
    wifiDirect,
    startTethering: makeStartTethering({ registry, permissions }),
    stopTethering: makeStopTethering({ registry }),
    system: createSystemSettings(Tether),
    copy: copyToClipboard,
    random: cryptoRandom,
    deviceLabel: deviceLabel(),
  };
};

export const container = createContainer();
