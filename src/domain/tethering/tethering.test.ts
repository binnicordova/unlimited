import { describe, expect, it } from '@jest/globals';

import { parseProxyPort } from '@/domain/proxy/proxy-settings';

import { remedyFor, tetherError } from './errors';
import { computeRate, connectedDeviceCount, EMPTY_STATS, sortClients, type ConnectedClient } from './traffic';
import { EMPTY_USAGE, recordSession } from './usage';

const client = (over: Partial<ConnectedClient>): ConnectedClient => ({
  address: '192.168.49.10',
  kind: 'unknown',
  deviceName: null,
  bytesUp: 0,
  bytesDown: 0,
  activeConnections: 0,
  totalConnections: 0,
  firstSeenAt: 0,
  lastSeenAt: 0,
  ...over,
});

describe('traffic', () => {
  it('computes rates from cumulative snapshots', () => {
    const a = { ...EMPTY_STATS, bytesDown: 1000, bytesUp: 100, updatedAt: 1000 };
    const b = { ...EMPTY_STATS, bytesDown: 3000, bytesUp: 300, updatedAt: 3000 };
    expect(computeRate(a, b)).toEqual({ down: 1000, up: 100 });
    expect(computeRate(EMPTY_STATS, b)).toEqual({ down: 0, up: 0 });
  });

  it('counts and sorts devices: online first, then by usage', () => {
    const now = 100_000;
    const idle = client({ address: '.1', bytesDown: 9e9, lastSeenAt: 0 });
    const busy = client({ address: '.2', bytesDown: 10, activeConnections: 2, lastSeenAt: now });
    const recent = client({ address: '.3', bytesDown: 500, lastSeenAt: now - 1000 });
    expect(sortClients([idle, busy, recent], now).map((c) => c.address)).toEqual(['.3', '.2', '.1']);
    const stats = { ...EMPTY_STATS, clients: [idle, busy, recent], joinedDevices: [{ name: 'Mac', address: null }] };
    expect(connectedDeviceCount(stats, now)).toBe(2);
  });
});

describe('usage', () => {
  it('records each session once', () => {
    const summary = { startedAt: 0, endedAt: 60_000, bytesUp: 1, bytesDown: 2, peakClients: 1, reason: 'user' as const };
    const once = recordSession(EMPTY_USAGE, summary);
    expect(once).toEqual({ sessions: 1, bytesUp: 1, bytesDown: 2, sharedMs: 60_000, lastEndedAt: 60_000 });
    expect(recordSession(once, summary)).toBe(once);
  });
});

describe('errors and settings', () => {
  it('maps native codes to remedies', () => {
    expect(tetherError('WIFI_DISABLED').code).toBe('WIFI_DISABLED');
    expect(tetherError('SOMETHING_NEW').code).toBe('UNKNOWN');
    expect(remedyFor('PERMISSION_DENIED')).toBe('grantPermission');
    expect(remedyFor('PORT_IN_USE')).toBe('changePort');
  });

  it('validates proxy ports', () => {
    expect(parseProxyPort('8000')).toEqual({ ok: true, value: 8000 });
    expect(parseProxyPort('80').ok).toBe(false);
    expect(parseProxyPort('abc').ok).toBe(false);
  });
});
