import type { Brand } from '@/core/brand';
import { err, ok, type Result } from '@/core/result';

export type ProxyPort = Brand<number, 'ProxyPort'>;
export type ProxyPortError = 'notANumber' | 'outOfRange';

/** 8000 keeps devices already configured for PdaNet 5.x working without changes. */
export const DEFAULT_PROXY_PORT = 8000 as ProxyPort;
export const PROXY_PORT_MIN = 1024;
export const PROXY_PORT_MAX = 65535;

export const parseProxyPort = (raw: string | number): Result<ProxyPort, ProxyPortError> => {
  const value = typeof raw === 'number' ? raw : Number(raw.trim());
  if (!Number.isInteger(value)) return err('notANumber');
  if (value < PROXY_PORT_MIN || value > PROXY_PORT_MAX) return err('outOfRange');
  return ok(value as ProxyPort);
};

/** "WiFi idle timer": minutes without devices before the hotspot turns itself off. 0 = never. */
export const IDLE_TIMEOUTS = [2, 10, 60, 0] as const;
export type IdleTimeout = (typeof IDLE_TIMEOUTS)[number];

/** "IPv6 Support": which address family the proxy dials first. */
export const IP_PREFERENCES = ['ipv4', 'ipv6'] as const;
export type IpPreference = (typeof IP_PREFERENCES)[number];

export type ProxySettings = {
  port: ProxyPort;
  ipPreference: IpPreference;
  idleTimeoutMinutes: IdleTimeout;
};

export const DEFAULT_PROXY_SETTINGS: ProxySettings = {
  port: DEFAULT_PROXY_PORT,
  ipPreference: 'ipv4',
  idleTimeoutMinutes: 0,
};

/** Where clients point their proxy settings. */
export type ProxyEndpoint = { host: string; port: number };

export const proxyAddress = ({ host, port }: ProxyEndpoint) => `${host}:${port}`;

/** Automatic proxy configuration URL; the proxy serves a PAC script at its root. */
export const pacUrl = ({ host, port }: ProxyEndpoint) => `http://${host}:${port}`;
