/** Wire types for the `Tether` native module. Mirrors the Kotlin `toMap()` payloads. */

export type NativeStatus = 'idle' | 'starting' | 'running' | 'stopping' | 'failed';

export type NativeStopReason = 'user' | 'idleTimeout' | 'wifiDisabled' | 'groupLost' | 'system';

export type NativeBand = 'auto' | '2.4' | '5';

export type NativeError = { code: string; message: string };

export type NativeGroup = {
  networkName: string;
  passphrase: string;
  ownerAddress: string;
  interfaceName: string | null;
  frequencyMhz: number;
  band: string;
};

export type NativeSessionSummary = {
  startedAt: number;
  endedAt: number;
  bytesUp: number;
  bytesDown: number;
  peakClients: number;
  reason: NativeStopReason;
};

export type NativeTetherState = {
  status: NativeStatus;
  requestId: string | null;
  transport: string | null;
  group: NativeGroup | null;
  proxyPort: number | null;
  startedAt: number | null;
  error: NativeError | null;
  lastSession: NativeSessionSummary | null;
};

export type NativeClient = {
  address: string;
  kind: string;
  deviceName: string | null;
  bytesUp: number;
  bytesDown: number;
  activeConnections: number;
  totalConnections: number;
  firstSeenAt: number;
  lastSeenAt: number;
  joined: boolean;
};

export type NativeJoinedDevice = { name: string | null; address: string | null };

export type NativeTetherStats = {
  clients: NativeClient[];
  joinedDevices: NativeJoinedDevice[];
  bytesUp: number;
  bytesDown: number;
  activeConnections: number;
  updatedAt: number;
};

export type NativeCapabilities = {
  wifiDirect: boolean;
  /** Android 15+: joined devices expose their IP, so names can be matched to traffic. */
  clientAddresses: boolean;
  sdkInt: number;
};

export type WifiDirectStartOptions = {
  networkName: string;
  passphrase: string;
  band: NativeBand;
  proxyPort: number;
  idleTimeoutMinutes: number;
  ipPreference: 'ipv4' | 'ipv6';
};

export type TetherModuleEvents = {
  onSystemHotspotChange: (status: { active: boolean | null }) => void;
  onStateChange: (state: NativeTetherState) => void;
  onStatsChange: (stats: NativeTetherStats) => void;
};
