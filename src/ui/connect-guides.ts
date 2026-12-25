import type { DeviceKind } from '@/domain/tethering/traffic';

export type GuideContext = { networkName: string; passphrase: string; proxyHost: string; proxyPort: number; pacUrl: string };

export type Guide = { id: string; title: string; kind: DeviceKind; steps: (c: GuideContext) => string[] };

const join = (c: GuideContext) => `Join the Wi-Fi network “${c.networkName}” with the password “${c.passphrase}”.`;

/** Step-by-step setup per platform, filled with the live network and proxy values. */
export const CONNECT_GUIDES: readonly Guide[] = [
  {
    id: 'ios',
    title: 'iPhone / iPad',
    kind: 'iphone',
    steps: (c) => [
      `Settings › Wi-Fi › ${join(c)}`,
      'Tap ⓘ next to the network › Configure Proxy › Automatic.',
      `URL: ${c.pacUrl} › Save. (Or Manual: server ${c.proxyHost}, port ${c.proxyPort}.)`,
      'Open Safari to check the connection.',
    ],
  },
  {
    id: 'mac',
    title: 'Mac',
    kind: 'mac',
    steps: (c) => [
      join(c),
      'System Settings › Wi-Fi › Details… next to the network › Proxies.',
      `Turn on “Automatic proxy configuration” with URL ${c.pacUrl} › OK.`,
      `Or turn on “Web proxy (HTTP)” and “Secure web proxy (HTTPS)” with ${c.proxyHost} port ${c.proxyPort}.`,
    ],
  },
  {
    id: 'windows',
    title: 'Windows',
    kind: 'windows',
    steps: (c) => [
      join(c),
      'Settings › Network & internet › Proxy.',
      `“Use setup script” › Edit › turn on, script address ${c.pacUrl} › Save.`,
      `Or “Manual proxy setup”: address ${c.proxyHost}, port ${c.proxyPort}. Turn it off when you leave.`,
    ],
  },
  {
    id: 'android',
    title: 'Android',
    kind: 'android',
    steps: (c) => [
      `${join(c)} Tip: scan the join QR on this phone with the other phone’s camera.`,
      'Long-press the network › Modify network (or ⚙ › Advanced) › Proxy.',
      `Choose “Proxy Auto-Config” with ${c.pacUrl}, or “Manual” with host ${c.proxyHost} and port ${c.proxyPort}.`,
    ],
  },
  {
    id: 'chromeos',
    title: 'Chromebook',
    kind: 'chromeos',
    steps: (c) => [
      join(c),
      'Settings › Network › Wi-Fi › the network › Proxy.',
      `“Automatic proxy configuration” with ${c.pacUrl}, or “Manual” with ${c.proxyHost}:${c.proxyPort}.`,
    ],
  },
  {
    id: 'other',
    title: 'Linux, TVs, consoles',
    kind: 'linux',
    steps: (c) => [
      join(c),
      `Set the HTTP and HTTPS proxy to ${c.proxyHost} port ${c.proxyPort} in the device's network settings.`,
      `Linux shell: export http_proxy=http://${c.proxyHost}:${c.proxyPort} https_proxy=http://${c.proxyHost}:${c.proxyPort}`,
    ],
  },
];
