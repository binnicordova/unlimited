import type {
  NativeSessionSummary,
  NativeTetherState,
  NativeTetherStats,
} from '@modules/tether';
import { tetherError } from '@/domain/tethering/errors';
import type { Session, SessionSummary } from '@/domain/tethering/session';
import { type TetherStats, toDeviceKind } from '@/domain/tethering/traffic';
import type { TransportKind } from '@/domain/tethering/transport';

/** Anti-corruption layer: native wire payloads → domain types. */

const toSummary = (s: NativeSessionSummary): SessionSummary => ({
  startedAt: s.startedAt,
  endedAt: s.endedAt,
  bytesUp: s.bytesUp,
  bytesDown: s.bytesDown,
  peakClients: s.peakClients,
  reason: s.reason,
});

export const toSession = (state: NativeTetherState, transport: TransportKind): Session => {
  switch (state.status) {
    case 'running':
      if (!state.group || state.proxyPort == null) return { status: 'starting', transport };
      return {
        status: 'running',
        transport,
        network: {
          name: state.group.networkName,
          passphrase: state.group.passphrase,
          band: state.group.band,
          frequencyMhz: state.group.frequencyMhz,
        },
        endpoint: { host: state.group.ownerAddress, port: state.proxyPort },
        startedAt: state.startedAt ?? Date.now(),
      };
    case 'starting':
    case 'stopping':
      return { status: state.status, transport };
    case 'failed':
      return { status: 'failed', transport, error: tetherError(state.error?.code, state.error?.message) };
    default:
      return { status: 'idle', lastSession: state.lastSession ? toSummary(state.lastSession) : null };
  }
};

export const toStats = (stats: NativeTetherStats): TetherStats => ({
  clients: stats.clients.map((c) => ({ ...c, kind: toDeviceKind(c.kind) })),
  joinedDevices: stats.joinedDevices,
  bytesUp: stats.bytesUp,
  bytesDown: stats.bytesDown,
  activeConnections: stats.activeConnections,
  updatedAt: stats.updatedAt,
});
