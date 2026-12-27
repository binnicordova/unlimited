/**
 * Ways this device can share its connection. Each kind gets its own adapter that
 * implements the `TetherTransport` port, so new releases add adapters, not rewrites.
 */
export type TransportKind = 'wifiDirect' | 'usb' | 'hotspotClient' | 'bluetooth' | 'wifiHotspot';

/** Copy (title, summary) lives in the UI dictionaries, keyed by kind. */
export type TransportDescriptor = {
  kind: TransportKind;
  /** First release that ships it. */
  release: string;
};

/** Product catalog, in release order. 6.0.0 ships Wi-Fi Direct; the rest follow in 6.0.x. */
export const TRANSPORT_CATALOG: readonly TransportDescriptor[] = [
  { kind: 'wifiDirect', release: '6.0.0' },
  { kind: 'usb', release: '6.0.1' },
  { kind: 'hotspotClient', release: '6.0.2' },
  { kind: 'bluetooth', release: '6.0.3' },
  { kind: 'wifiHotspot', release: '6.0.4' },
];

export const describeTransport = (kind: TransportKind): TransportDescriptor =>
  TRANSPORT_CATALOG.find((t) => t.kind === kind) ?? TRANSPORT_CATALOG[0];
