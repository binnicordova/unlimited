import type { DeviceKind } from '@/domain/tethering/traffic';

export type GuideContext = { networkName: string; passphrase: string; proxyHost: string; proxyPort: number; pacUrl: string };

export type GuideId = 'ios' | 'mac' | 'windows' | 'android' | 'chromeos' | 'linux' | 'other';

export const PROXYBRIDGE_DOWNLOAD = 'https://proxybridge.interceptsuite.com/download/';

/** Platforms with a setup guide, in display order; their copy lives in the i18n dictionaries (`t.guides`). */
export const CONNECT_GUIDES: readonly { id: GuideId; kind: DeviceKind }[] = [
  { id: 'ios', kind: 'iphone' },
  { id: 'mac', kind: 'mac' },
  { id: 'windows', kind: 'windows' },
  { id: 'android', kind: 'android' },
  { id: 'chromeos', kind: 'chromeos' },
  { id: 'linux', kind: 'linux' },
  { id: 'other', kind: 'unknown' },
];
