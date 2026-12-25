import type { Unsubscribe } from '@/core/brand';
import type { Result } from '@/core/result';
import type { ProxySettings } from '@/domain/proxy/proxy-settings';
import type { HotspotConfig } from '@/domain/wifi-direct/hotspot-config';

import type { TetherError } from './errors';
import type { Session } from './session';
import type { TetherStats } from './traffic';
import type { TransportKind } from './transport';

/** Validated options per transport. New transports add an entry here. */
export type TransportOptions = {
  wifiDirect: { hotspot: HotspotConfig; proxy: ProxySettings };
};

export type SupportedKind = keyof TransportOptions;

/**
 * Port every connection-sharing adapter implements (Hexagonal architecture).
 * Starting an already running transport restarts it with the new options.
 */
export type TetherTransport<K extends SupportedKind = SupportedKind> = {
  readonly kind: K;
  isSupported(): boolean;
  start(options: TransportOptions[K]): Promise<Result<Session, TetherError>>;
  stop(): Promise<Session>;
  currentSession(): Session;
  currentStats(): TetherStats;
  onSession(listener: (session: Session) => void): Unsubscribe;
  onStats(listener: (stats: TetherStats) => void): Unsubscribe;
};

/** Runtime permissions a transport needs (Nearby devices, notifications…). */
export type PermissionGateway = {
  ensure(kind: TransportKind): Promise<Result<void, TetherError>>;
};

/** Looks up adapters by kind (Strategy + Registry). */
export type TransportRegistry = {
  get<K extends SupportedKind>(kind: K): TetherTransport<K> | undefined;
  kinds(): SupportedKind[];
};
