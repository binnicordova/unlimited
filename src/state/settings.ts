import { atom } from 'jotai';

import { container } from '@/composition';
import { APP_INFO } from '@/core/app-info';
import { DEFAULT_PROXY_SETTINGS, type ProxySettings } from '@/domain/proxy/proxy-settings';
import { EMPTY_USAGE, type UsageTotals } from '@/domain/tethering/usage';
import {
  createDefaultHotspotConfig,
  type HotspotConfigInput,
  validateHotspotConfig,
} from '@/domain/wifi-direct/hotspot-config';
import { persistedAtom } from '@/infrastructure/storage/persisted-atom';

/** Persisted on-device settings. Keys are versioned so future schema changes can migrate. */

export const hotspotConfigAtom = persistedAtom<HotspotConfigInput>(
  'wifiDirect.hotspot.v1',
  createDefaultHotspotConfig(container.deviceLabel, APP_INFO.ssidSuffix, container.random),
);

export const proxySettingsAtom = persistedAtom<ProxySettings>('proxy.settings.v1', DEFAULT_PROXY_SETTINGS);

export const usageAtom = persistedAtom<UsageTotals>('usage.totals.v1', EMPTY_USAGE);

export const hotspotValidationAtom = atom((get) => validateHotspotConfig(get(hotspotConfigAtom)));
