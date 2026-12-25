import * as Clipboard from 'expo-clipboard';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { Linking } from 'react-native';

import type { RandomSource } from '@/core/brand';
import type { TetherNativeModule } from '@modules/tether';

export const cryptoRandom: RandomSource = (size) => Crypto.getRandomBytes(size);

/** "SM-A266M" on Samsung: the same label the 5.x network name used. */
export const deviceLabel = (): string => Device.modelName ?? Device.deviceName ?? 'Android';

export const copyToClipboard = (text: string) => Clipboard.setStringAsync(text).then(() => undefined);

export type SystemSettings = {
  openWifiPanel(): Promise<void>;
  openBatteryOptimization(): Promise<void>;
  openAppSettings(): Promise<void>;
  isIgnoringBatteryOptimizations(): boolean;
};

export const createSystemSettings = (native: TetherNativeModule | null): SystemSettings => ({
  openWifiPanel: () =>
    Linking.sendIntent('android.settings.panel.action.WIFI').catch(() =>
      Linking.sendIntent('android.settings.WIFI_SETTINGS'),
    ),
  openBatteryOptimization: () => Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS'),
  openAppSettings: () => Linking.openSettings(),
  isIgnoringBatteryOptimizations: () => native?.isIgnoringBatteryOptimizations() ?? true,
});
