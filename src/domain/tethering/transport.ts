/**
 * Ways this device can share its connection. Each kind gets its own adapter that
 * implements the `TetherTransport` port, so new releases add adapters, not rewrites.
 */
export type TransportKind = 'wifiDirect' | 'usb' | 'hotspotClient' | 'bluetooth' | 'wifiHotspot';

export type TransportDescriptor = {
  kind: TransportKind;
  title: string;
  summary: string;
  /** First release that ships it. */
  release: string;
};

/** Product catalog, in release order. 6.0.0 ships Wi-Fi Direct; the rest follow in 6.0.x. */
export const TRANSPORT_CATALOG: readonly TransportDescriptor[] = [
  {
    kind: 'wifiDirect',
    title: 'WiFi Direct Hotspot',
    summary: 'Share mobile data over Wi-Fi Direct with any device',
    release: '6.0.0',
  },
  { kind: 'usb', title: 'USB Tether', summary: 'Share with a computer over a USB cable', release: '6.0.1' },
  {
    kind: 'hotspotClient',
    title: 'Connect to a Hotspot',
    summary: 'Get online through another Android device',
    release: '6.0.2',
  },
  { kind: 'bluetooth', title: 'Bluetooth Mode', summary: 'Share with a computer over Bluetooth', release: '6.0.3' },
  {
    kind: 'wifiHotspot',
    title: 'Classic Wi-Fi Hotspot',
    summary: 'Local-only hotspot fallback on supported models',
    release: '6.0.4',
  },
];

export const describeTransport = (kind: TransportKind): TransportDescriptor =>
  TRANSPORT_CATALOG.find((t) => t.kind === kind) ?? TRANSPORT_CATALOG[0];
