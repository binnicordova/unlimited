import { describe, expect, it } from '@jest/globals';

import type { NativeTetherState } from '@modules/tether';

import { toSession, toStats } from './mappers';

const base: NativeTetherState = {
  status: 'idle',
  requestId: null,
  transport: null,
  group: null,
  proxyPort: null,
  startedAt: null,
  error: null,
  lastSession: null,
};

describe('native → domain mapping', () => {
  it('maps a running group to a session with its proxy endpoint', () => {
    const session = toSession(
      {
        ...base,
        status: 'running',
        group: {
          networkName: 'DIRECT-ab-Phone',
          passphrase: 'secret123',
          ownerAddress: '192.168.49.1',
          interfaceName: 'p2p-wlan0-0',
          frequencyMhz: 5745,
          band: '5',
        },
        proxyPort: 8000,
        startedAt: 42,
      },
      'wifiDirect',
    );
    expect(session).toEqual({
      status: 'running',
      transport: 'wifiDirect',
      network: { name: 'DIRECT-ab-Phone', passphrase: 'secret123', band: '5', frequencyMhz: 5745 },
      endpoint: { host: '192.168.49.1', port: 8000 },
      startedAt: 42,
    });
  });

  it('treats an incomplete running payload as still starting', () => {
    expect(toSession({ ...base, status: 'running' }, 'wifiDirect')).toEqual({ status: 'starting', transport: 'wifiDirect' });
  });

  it('normalizes unknown error codes', () => {
    const session = toSession({ ...base, status: 'failed', error: { code: 'NEW_CODE', message: 'x' } }, 'wifiDirect');
    expect(session).toEqual({ status: 'failed', transport: 'wifiDirect', error: { code: 'UNKNOWN', message: 'x' } });
  });

  it('maps client kinds defensively', () => {
    const stats = toStats({
      clients: [
        {
          address: '192.168.49.17',
          kind: 'toaster',
          deviceName: null,
          bytesUp: 1,
          bytesDown: 2,
          activeConnections: 0,
          totalConnections: 1,
          firstSeenAt: 0,
          lastSeenAt: 0,
          joined: false,
        },
      ],
      joinedDevices: [],
      bytesUp: 1,
      bytesDown: 2,
      activeConnections: 0,
      updatedAt: 0,
    });
    expect(stats.clients[0].kind).toBe('unknown');
  });
});
