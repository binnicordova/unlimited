/** Error codes shared with the native module (`ErrorCode` in Kotlin). */
export const TETHER_ERROR_CODES = [
  'UNSUPPORTED',
  'PERMISSION_DENIED',
  'WIFI_DISABLED',
  'P2P_BUSY',
  'PORT_IN_USE',
  'GROUP_CREATE_FAILED',
  'START_TIMEOUT',
  'UNKNOWN',
] as const;

export type TetherErrorCode = (typeof TETHER_ERROR_CODES)[number];

export type TetherError = { code: TetherErrorCode; message: string };

/** What the user can do about an error. The UI turns each remedy into one button. */
export type Remedy = 'grantPermission' | 'enableWifi' | 'stopOtherHotspot' | 'changePort' | 'retry' | 'none';

export const toErrorCode = (code: string | null | undefined): TetherErrorCode =>
  TETHER_ERROR_CODES.includes(code as TetherErrorCode) ? (code as TetherErrorCode) : 'UNKNOWN';

export const tetherError = (code: string | null | undefined, message = ''): TetherError => ({
  code: toErrorCode(code),
  message,
});

export const remedyFor = (code: TetherErrorCode): Remedy => {
  switch (code) {
    case 'PERMISSION_DENIED':
      return 'grantPermission';
    case 'WIFI_DISABLED':
      return 'enableWifi';
    case 'P2P_BUSY':
      return 'stopOtherHotspot';
    case 'PORT_IN_USE':
      return 'changePort';
    case 'UNSUPPORTED':
      return 'none';
    default:
      return 'retry';
  }
};
