import { err, map, mapError, type Result } from '@/core/result';
import type { ProxySettings } from '@/domain/proxy/proxy-settings';
import { tetherError, type TetherError } from '@/domain/tethering/errors';
import type {
  PermissionGateway,
  SupportedKind,
  TransportOptions,
  TransportRegistry,
} from '@/domain/tethering/ports';
import { IDLE_SESSION, type Session } from '@/domain/tethering/session';
import {
  type HotspotConfigErrors,
  type HotspotConfigInput,
  validateHotspotConfig,
} from '@/domain/wifi-direct/hotspot-config';

/** Raw (unvalidated) request per transport; a discriminated union that grows with each release. */
export type StartRequest = { kind: 'wifiDirect'; hotspot: HotspotConfigInput; proxy: ProxySettings };

export type StartFailure = { type: 'invalidConfig'; errors: HotspotConfigErrors } | { type: 'tether'; error: TetherError };

const validateRequest = (
  request: StartRequest,
): Result<TransportOptions[SupportedKind], StartFailure> => {
  switch (request.kind) {
    case 'wifiDirect':
      return mapError(
        map(validateHotspotConfig(request.hotspot), (hotspot) => ({ hotspot, proxy: request.proxy })),
        (errors): StartFailure => ({ type: 'invalidConfig', errors }),
      );
  }
};

export type StartTethering = (request: StartRequest) => Promise<Result<Session, StartFailure>>;
export type StopTethering = (kind: SupportedKind) => Promise<Session>;

type Deps = { registry: TransportRegistry; permissions: PermissionGateway };

/** Validate → check support → ask permissions → start (or restart) the transport. */
export const makeStartTethering =
  ({ registry, permissions }: Deps): StartTethering =>
  async (request) => {
    const transport = registry.get(request.kind);
    if (!transport?.isSupported()) {
      return err({ type: 'tether', error: tetherError('UNSUPPORTED', 'This device cannot host this connection.') });
    }
    const options = validateRequest(request);
    if (!options.ok) return options;
    const granted = await permissions.ensure(request.kind);
    if (!granted.ok) return err({ type: 'tether', error: granted.error });
    const started = await transport.start(options.value);
    return mapError(started, (error): StartFailure => ({ type: 'tether', error }));
  };

export const makeStopTethering =
  ({ registry }: Pick<Deps, 'registry'>): StopTethering =>
  async (kind) =>
    (await registry.get(kind)?.stop()) ?? IDLE_SESSION;
