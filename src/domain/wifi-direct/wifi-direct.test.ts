import { describe, expect, it } from '@jest/globals';

import type { RandomSource } from '@/core/brand';

import {
  createDefaultHotspotConfig,
  describeFrequency,
  validateHotspotConfig,
  wifiJoinPayload,
} from './hotspot-config';
import { generateNetworkName, parseNetworkName } from './network-name';
import { generatePassphrase, parsePassphrase } from './passphrase';

/** Deterministic randomness: 0, 1, 2, … */
const sequence = (): RandomSource => {
  let n = 0;
  return (size) => Uint8Array.from({ length: size }, () => n++ % 256);
};

describe('network name', () => {
  it('accepts the names Android allows', () => {
    expect(parseNetworkName('DIRECT-47-SM-A266M-PdaNet').ok).toBe(true);
    expect(parseNetworkName('  DIRECT-ab  ').ok).toBe(true);
  });

  it('rejects names Android would refuse', () => {
    expect(parseNetworkName('')).toEqual({ ok: false, error: 'empty' });
    expect(parseNetworkName('MyHotspot')).toEqual({ ok: false, error: 'prefix' });
    expect(parseNetworkName('DIRECT-a-x')).toEqual({ ok: false, error: 'prefix' });
    expect(parseNetworkName(`DIRECT-ab-${'x'.repeat(30)}`)).toEqual({ ok: false, error: 'tooLong' });
    expect(parseNetworkName('DIRECT-ab-ññññññññññn').ok).toBe(true); // 10 + 10×2 + 1 = 31 bytes
    expect(parseNetworkName('DIRECT-ab-ññññññññññññ')).toEqual({ ok: false, error: 'tooLong' }); // 34 bytes
  });

  it('generates valid names from a device label', () => {
    const name = generateNetworkName('SM-A266M', 'Unlimited', sequence());
    expect(name).toBe('DIRECT-AB-SM-A266M-Unlimited');
    expect(parseNetworkName(name).ok).toBe(true);
    const long = generateNetworkName('Some Very Long Device Model Name XL', 'Unlimited', sequence());
    expect(parseNetworkName(long).ok).toBe(true);
  });
});

describe('passphrase', () => {
  it('enforces WPA2 rules', () => {
    expect(parsePassphrase('1234567').ok).toBe(false);
    expect(parsePassphrase('12345678').ok).toBe(true);
    expect(parsePassphrase('x'.repeat(64)).ok).toBe(false);
    expect(parsePassphrase('contraseña1').ok).toBe(false);
  });

  it('generates readable, valid passphrases', () => {
    const pass = generatePassphrase(sequence());
    expect(pass).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(parsePassphrase(pass).ok).toBe(true);
  });
});

describe('hotspot config', () => {
  it('reports every invalid field at once', () => {
    expect(validateHotspotConfig({ networkName: 'bad', passphrase: 'short', band: '5' })).toEqual({
      ok: false,
      error: { networkName: 'prefix', passphrase: 'tooShort' },
    });
  });

  it('creates valid defaults', () => {
    const config = createDefaultHotspotConfig('Pixel 9', 'Unlimited', sequence());
    expect(validateHotspotConfig(config).ok).toBe(true);
    expect(config.band).toBe('auto');
  });

  it('escapes the Wi-Fi QR payload', () => {
    expect(wifiJoinPayload('DIRECT-ab;x', 'p:a"ss\\')).toBe('WIFI:T:WPA;S:DIRECT-ab\\;x;P:p\\:a\\"ss\\\\;;');
  });

  it('describes channels', () => {
    expect(describeFrequency(5745)).toBe('5 GHz · ch 149');
    expect(describeFrequency(2437)).toBe('2.4 GHz · ch 6');
    expect(describeFrequency(0)).toBeNull();
  });
});
