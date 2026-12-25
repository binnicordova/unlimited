export const DEVICE_KINDS = [
  'iphone',
  'ipad',
  'mac',
  'apple',
  'windows',
  'android',
  'chromeos',
  'linux',
  'unknown',
] as const;

export type DeviceKind = (typeof DEVICE_KINDS)[number];

export const toDeviceKind = (value: string): DeviceKind =>
  DEVICE_KINDS.includes(value as DeviceKind) ? (value as DeviceKind) : 'unknown';

/** A device using the shared connection, identified by its IP in the group. */
export type ConnectedClient = {
  address: string;
  kind: DeviceKind;
  deviceName: string | null;
  bytesUp: number;
  bytesDown: number;
  activeConnections: number;
  totalConnections: number;
  firstSeenAt: number;
  lastSeenAt: number;
};

/** A device associated with the shared network; it may not be sending traffic yet. */
export type JoinedDevice = { name: string | null; address: string | null };

export type TetherStats = {
  clients: ConnectedClient[];
  joinedDevices: JoinedDevice[];
  bytesUp: number;
  bytesDown: number;
  activeConnections: number;
  updatedAt: number;
};

export const EMPTY_STATS: TetherStats = {
  clients: [],
  joinedDevices: [],
  bytesUp: 0,
  bytesDown: 0,
  activeConnections: 0,
  updatedAt: 0,
};

export type TrafficRate = { up: number; down: number };

export const ZERO_RATE: TrafficRate = { up: 0, down: 0 };

/** Bytes per second between two cumulative snapshots. */
export const computeRate = (previous: TetherStats, next: TetherStats): TrafficRate => {
  const seconds = (next.updatedAt - previous.updatedAt) / 1000;
  if (previous.updatedAt === 0 || seconds <= 0) return ZERO_RATE;
  return {
    up: Math.max(0, (next.bytesUp - previous.bytesUp) / seconds),
    down: Math.max(0, (next.bytesDown - previous.bytesDown) / seconds),
  };
};

const RECENT_MS = 60_000;

export const isOnline = (client: ConnectedClient, now: number) =>
  client.activeConnections > 0 || now - client.lastSeenAt < RECENT_MS;

/** Devices on the network: the larger of "joined" (Wi-Fi level) and "online" (traffic level). */
export const connectedDeviceCount = (stats: TetherStats, now: number) =>
  Math.max(stats.joinedDevices.length, stats.clients.filter((c) => isOnline(c, now)).length);

/** Online first, then by most traffic. */
export const sortClients = (clients: ConnectedClient[], now: number): ConnectedClient[] =>
  [...clients].sort(
    (a, b) =>
      Number(isOnline(b, now)) - Number(isOnline(a, now)) || b.bytesUp + b.bytesDown - (a.bytesUp + a.bytesDown),
  );
