import { type Brand, pick, type RandomSource } from '@/core/brand';
import { utf8Length } from '@/core/format';
import { err, ok, type Result } from '@/core/result';

/** A Wi-Fi Direct network name accepted by Android: `DIRECT-xy…`, at most 32 UTF-8 bytes. */
export type NetworkName = Brand<string, 'NetworkName'>;

export type NetworkNameError = 'empty' | 'prefix' | 'tooLong' | 'invalidCharacters';

export const NETWORK_NAME_MAX_BYTES = 32;
export const NETWORK_NAME_PREFIX = 'DIRECT-';

const PREFIX_PATTERN = /^DIRECT-[A-Za-z0-9]{2}/;
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;
const ALPHANUMERIC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export const parseNetworkName = (raw: string): Result<NetworkName, NetworkNameError> => {
  const value = raw.trim();
  if (value.length === 0) return err('empty');
  if (!PREFIX_PATTERN.test(value)) return err('prefix');
  if (CONTROL_CHARACTERS.test(value)) return err('invalidCharacters');
  if (utf8Length(value) > NETWORK_NAME_MAX_BYTES) return err('tooLong');
  return ok(value as NetworkName);
};

/** Keeps a device label SSID-friendly: ASCII letters, digits and dashes. */
const sanitizeLabel = (label: string): string =>
  label
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

/** e.g. `DIRECT-k7-SM-A266M-Unlimited`, trimmed to fit 32 bytes. */
export const generateNetworkName = (deviceLabel: string, suffix: string, random: RandomSource): NetworkName => {
  const head = `${NETWORK_NAME_PREFIX}${pick(ALPHANUMERIC, 2, random)}`;
  const tail = [sanitizeLabel(deviceLabel), sanitizeLabel(suffix)].filter(Boolean).join('-');
  const name = tail ? `${head}-${tail}` : head;
  return name.slice(0, NETWORK_NAME_MAX_BYTES).replace(/-$/, '') as NetworkName;
};
