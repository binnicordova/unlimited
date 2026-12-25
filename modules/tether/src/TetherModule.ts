import { NativeModule, requireOptionalNativeModule } from 'expo';

import type {
  NativeCapabilities,
  NativeTetherState,
  NativeTetherStats,
  TetherModuleEvents,
  WifiDirectStartOptions,
} from './Tether.types';

export declare class TetherNativeModule extends NativeModule<TetherModuleEvents> {
  getCapabilities(): NativeCapabilities;
  getState(): NativeTetherState;
  getStats(): NativeTetherStats;
  isIgnoringBatteryOptimizations(): boolean;
  /** Resolves with the settled state: `running`, or `failed` with an error code. Never rejects for domain errors. */
  startWifiDirect(options: WifiDirectStartOptions): Promise<NativeTetherState>;
  stop(): Promise<NativeTetherState>;
}

/** `null` on platforms without the native module (iOS, web): adapters report "unsupported". */
export default requireOptionalNativeModule<TetherNativeModule>('Tether');
