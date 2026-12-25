import { atom } from 'jotai';

import type { StartFailure, StartRequest } from '@/application/tethering';
import { container } from '@/composition';
import type { SupportedKind, TetherTransport } from '@/domain/tethering/ports';
import { isRunning, type Session } from '@/domain/tethering/session';
import { computeRate, type TetherStats, type TrafficRate, ZERO_RATE } from '@/domain/tethering/traffic';
import { recordSession } from '@/domain/tethering/usage';

import { hotspotConfigAtom, proxySettingsAtom, usageAtom } from './settings';

/**
 * Atoms for one transport, fed by its native events while something is subscribed
 * (Observer). Reused as-is by every future transport: one factory, no duplication.
 */
const createTransportAtoms = <K extends SupportedKind>(transport: TetherTransport<K>) => {
  const sessionValue = atom<Session>(transport.currentSession());
  const statsValue = atom<TetherStats>(transport.currentStats());
  const rateAtom = atom<TrafficRate>(ZERO_RATE);

  const sessionAtom = atom(
    (get) => get(sessionValue),
    (_get, set, next: Session) => {
      set(sessionValue, next);
      if (next.status === 'idle' && next.lastSession) {
        const summary = next.lastSession;
        set(usageAtom, (usage) => recordSession(usage, summary));
      }
    },
  );
  sessionAtom.onMount = (set) => {
    set(transport.currentSession());
    return transport.onSession(set);
  };

  const statsAtom = atom(
    (get) => get(statsValue),
    (get, set, next: TetherStats) => {
      set(rateAtom, computeRate(get(statsValue), next));
      set(statsValue, next);
    },
  );
  statsAtom.onMount = (set) => {
    set(transport.currentStats());
    return transport.onStats(set);
  };

  return { sessionAtom, statsAtom, rateAtom: atom((get) => get(rateAtom)) };
};

export const wifiDirect = createTransportAtoms(container.wifiDirect);

type PendingAction = 'start' | 'stop' | null;

export const pendingActionAtom = atom<PendingAction>(null);
/** The request the running session was started with: drives the "restart to apply" prompt. */
const appliedRequestAtom = atom<StartRequest | null>(null);
const lastFailureAtom = atom<{ failure: StartFailure; request: StartRequest } | null>(null);

const currentRequestAtom = atom<StartRequest>((get) => ({
  kind: 'wifiDirect',
  hotspot: get(hotspotConfigAtom),
  proxy: get(proxySettingsAtom),
}));

const sameRequest = (a: StartRequest, b: StartRequest) => JSON.stringify(a) === JSON.stringify(b);

/** The last start failure, hidden once the settings it happened with have changed. */
export const startFailureAtom = atom((get) => {
  const last = get(lastFailureAtom);
  return last && sameRequest(last.request, get(currentRequestAtom)) ? last.failure : null;
});

/** Starts, or restarts with the current settings when already running. */
export const startHotspotAtom = atom(null, async (get, set) => {
  if (get(pendingActionAtom)) return;
  const request = get(currentRequestAtom);
  set(pendingActionAtom, 'start');
  set(lastFailureAtom, null);
  try {
    const result = await container.startTethering(request);
    if (result.ok) set(appliedRequestAtom, request);
    else set(lastFailureAtom, { failure: result.error, request });
  } finally {
    set(pendingActionAtom, null);
  }
});

export const stopHotspotAtom = atom(null, async (get, set) => {
  if (get(pendingActionAtom)) return;
  set(pendingActionAtom, 'stop');
  set(lastFailureAtom, null);
  try {
    await container.stopTethering('wifiDirect');
    set(appliedRequestAtom, null);
  } finally {
    set(pendingActionAtom, null);
  }
});

export const toggleHotspotAtom = atom(null, (_get, set, on: boolean) =>
  on ? set(startHotspotAtom) : set(stopHotspotAtom),
);

export const dismissFailureAtom = atom(null, (_get, set) => set(lastFailureAtom, null));

/** Settings changed while running → offer a one-tap restart. */
export const needsRestartAtom = atom((get) => {
  const session = get(wifiDirect.sessionAtom);
  const applied = get(appliedRequestAtom);
  if (!isRunning(session)) return false;
  const current = get(currentRequestAtom);
  if (applied) return !sameRequest(applied, current);
  // Running from a previous app launch: compare what is observable.
  return (
    session.network.name !== current.hotspot.networkName ||
    session.network.passphrase !== current.hotspot.passphrase ||
    session.endpoint.port !== current.proxy.port
  );
});
