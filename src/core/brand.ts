declare const brand: unique symbol;

/** Nominal typing: a value that passed a smart constructor (e.g. `NetworkName`). */
export type Brand<T, B extends string> = T & { readonly [brand]: B };

export type Unsubscribe = () => void;

/** Source of randomness, injected so domain logic stays deterministic in tests. */
export type RandomSource = (size: number) => Uint8Array;

/** Uniformly picks `length` characters from `alphabet` (rejection sampling, no modulo bias). */
export const pick = (alphabet: string, length: number, random: RandomSource): string => {
  const limit = 256 - (256 % alphabet.length);
  let out = '';
  while (out.length < length) {
    for (const byte of random(length * 2)) {
      if (byte < limit) out += alphabet[byte % alphabet.length];
      if (out.length === length) break;
    }
  }
  return out;
};
