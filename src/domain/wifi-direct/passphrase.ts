import { type Brand, pick, type RandomSource } from '@/core/brand';
import { err, ok, type Result } from '@/core/result';

/** WPA2 passphrase: 8–63 printable ASCII characters. */
export type Passphrase = Brand<string, 'Passphrase'>;

export type PassphraseError = 'tooShort' | 'tooLong' | 'invalidCharacters';

export const PASSPHRASE_MIN = 8;
export const PASSPHRASE_MAX = 63;

const PRINTABLE_ASCII = /^[\x20-\x7E]+$/;
/** No look-alikes (0/O, 1/l/I): easy to type on a TV, console or someone else's laptop. */
const READABLE = 'abcdefghjkmnpqrstuvwxyz23456789';

export const parsePassphrase = (raw: string): Result<Passphrase, PassphraseError> => {
  if (raw.length < PASSPHRASE_MIN) return err('tooShort');
  if (raw.length > PASSPHRASE_MAX) return err('tooLong');
  if (!PRINTABLE_ASCII.test(raw)) return err('invalidCharacters');
  return ok(raw as Passphrase);
};

/** e.g. `k7mq-9xrt-2vpd`: ~60 bits of entropy, far stronger than an 8-digit PIN. */
export const generatePassphrase = (random: RandomSource): Passphrase =>
  [0, 1, 2].map(() => pick(READABLE, 4, random)).join('-') as Passphrase;
