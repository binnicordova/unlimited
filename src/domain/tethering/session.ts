import type { ProxyEndpoint } from '@/domain/proxy/proxy-settings';

import type { TetherError } from './errors';
import type { TransportKind } from './transport';

export type StopReason = 'user' | 'idleTimeout' | 'wifiDisabled' | 'groupLost' | 'system';

/** The network clients join (Wi-Fi Direct today; other transports describe theirs). */
export type SharedNetwork = {
  name: string;
  passphrase: string;
  band: string;
  frequencyMhz: number;
};

export type SessionSummary = {
  startedAt: number;
  endedAt: number;
  bytesUp: number;
  bytesDown: number;
  peakClients: number;
  reason: StopReason;
};

/** Lifecycle of one tethering session, as a discriminated union (State pattern). */
export type Session =
  | { status: 'idle'; lastSession: SessionSummary | null }
  | { status: 'starting'; transport: TransportKind }
  | {
      status: 'running';
      transport: TransportKind;
      network: SharedNetwork;
      endpoint: ProxyEndpoint;
      startedAt: number;
    }
  | { status: 'stopping'; transport: TransportKind }
  | { status: 'failed'; transport: TransportKind; error: TetherError };

export type SessionStatus = Session['status'];
export const canSwitchToSystemHotspot = (status: SessionStatus) => status === 'idle' || status === 'failed';
export type RunningSession = Extract<Session, { status: 'running' }>;

export const IDLE_SESSION: Session = { status: 'idle', lastSession: null };

export const isRunning = (session: Session): session is RunningSession => session.status === 'running';

/** Busy = a transition is in flight; the toggle must not fire again. */
export const isBusy = (session: Session) => session.status === 'starting' || session.status === 'stopping';

/** Whether the main switch shows "on". */
export const isSwitchedOn = (session: Session) => session.status === 'running' || session.status === 'starting';

export const sessionDuration = (session: Session, now: number): number =>
  isRunning(session) ? Math.max(0, now - session.startedAt) : 0;
