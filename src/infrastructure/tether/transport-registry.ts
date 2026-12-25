import type { SupportedKind, TetherTransport, TransportRegistry } from '@/domain/tethering/ports';

type TransportMap = { [K in SupportedKind]?: TetherTransport<K> };

/** Strategy registry: 6.0.x releases register USB, Bluetooth… adapters here. */
export const createTransportRegistry = (transports: TransportMap): TransportRegistry => ({
  get: <K extends SupportedKind>(kind: K) => transports[kind] as TetherTransport<K> | undefined,
  kinds: () => Object.keys(transports) as SupportedKind[],
});
