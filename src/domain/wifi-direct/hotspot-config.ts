import type { RandomSource } from '@/core/brand';
import { err, ok, type Result } from '@/core/result';

import { generateNetworkName, type NetworkName, type NetworkNameError, parseNetworkName } from './network-name';
import { generatePassphrase, type Passphrase, type PassphraseError, parsePassphrase } from './passphrase';

export const BANDS = ['auto', '2.4', '5'] as const;
export type Band = (typeof BANDS)[number];

export const isBand = (value: unknown): value is Band => BANDS.includes(value as Band);

/** Raw, user-editable settings (what we persist). */
export type HotspotConfigInput = {
  networkName: string;
  passphrase: string;
  band: Band;
};

/** Validated settings: safe to hand to a transport. */
export type HotspotConfig = {
  networkName: NetworkName;
  passphrase: Passphrase;
  band: Band;
};

export type HotspotConfigErrors = {
  networkName?: NetworkNameError;
  passphrase?: PassphraseError;
};

export const validateHotspotConfig = (input: HotspotConfigInput): Result<HotspotConfig, HotspotConfigErrors> => {
  const networkName = parseNetworkName(input.networkName);
  const passphrase = parsePassphrase(input.passphrase);
  if (networkName.ok && passphrase.ok) {
    return ok({ networkName: networkName.value, passphrase: passphrase.value, band: isBand(input.band) ? input.band : 'auto' });
  }
  return err({
    networkName: networkName.ok ? undefined : networkName.error,
    passphrase: passphrase.ok ? undefined : passphrase.error,
  });
};

export const createDefaultHotspotConfig = (
  deviceLabel: string,
  ssidSuffix: string,
  random: RandomSource,
): HotspotConfigInput => ({
  networkName: generateNetworkName(deviceLabel, ssidSuffix, random),
  passphrase: generatePassphrase(random),
  band: 'auto',
});

/** 5745 MHz → "5 GHz · ch 149"; 2437 → "2.4 GHz · ch 6". */
export const describeFrequency = (frequencyMhz: number): string | null => {
  if (frequencyMhz >= 2412 && frequencyMhz <= 2484) {
    return `2.4 GHz · ch ${frequencyMhz === 2484 ? 14 : (frequencyMhz - 2407) / 5}`;
  }
  if (frequencyMhz >= 5160 && frequencyMhz <= 5885) return `5 GHz · ch ${(frequencyMhz - 5000) / 5}`;
  if (frequencyMhz >= 5925 && frequencyMhz <= 7125) return `6 GHz · ch ${(frequencyMhz - 5950) / 5}`;
  return null;
};

const escapeQr = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');

/**
 * Standard Wi-Fi join QR payload (`WIFI:T:WPA;S:…;P:…;;`). Phone cameras on
 * Android and iOS scan it to join without typing the password.
 */
export const wifiJoinPayload = (networkName: string, passphrase: string): string =>
  `WIFI:T:WPA;S:${escapeQr(networkName)};P:${escapeQr(passphrase)};;`;
