# Release plan

6.0.0 ships one transport, **Wi-Fi Direct Hotspot**, built so that every later transport is a new adapter rather than a rewrite.

The native **proxy engine** (`modules/tether/.../proxy`) does not depend on the transport. The JS **`TetherTransport` port** (`src/domain/tethering/ports.ts`) is the contract each transport implements. A new transport needs four things:

1. A Kotlin transport next to `wifidirect/`, wired into `TetherService`.
2. An adapter in `src/infrastructure/tether/` that implements `TetherTransport<'kind'>`.
3. An entry in `TransportOptions` (domain) and in the registry (`src/composition.ts`).
4. Its row in `TRANSPORT_CATALOG`. The home screen moves it from "Coming next" to live on its own.

## 6.0.0: Wi-Fi Direct Hotspot ✅

### Network and proxy

- A Wi-Fi Direct group with a custom name, password and band (2.4 GHz, 5 GHz or Auto).
- An HTTP/HTTPS proxy on `192.168.49.1:8000`: CONNECT tunnels, plain HTTP, WebSockets.
- A PAC file at the proxy root, so clients can use automatic proxy setup.
- Compatible with devices already configured for PdaNet 5.x: same subnet, port and PAC URL.
- Safety:
  - The proxy only serves clients on the local network.
  - The port is bound before Wi-Fi Direct is touched.
  - The app never removes another app's group.

### Devices and traffic

- Connected devices with their type (iPhone, iPad, Mac, Windows, Android, ChromeOS, Linux), IP, live up/down totals and active connections.
- Android 15+ also reports devices that joined but haven't set up the proxy yet.
- Live throughput, uptime, channel and band.

### Connecting

- A Wi-Fi join QR code instead of WPS. There is no public WPS API for group owners on Android 10+.
- Copy buttons for the name, password and proxy.
- Per-platform connection guides filled in with the live values.

### Settings

- **WiFi idle timer:** 2, 10 or 60 minutes, or Never.
- **IP priority:** IPv4 first or IPv6 first.
- **Proxy port:** configurable.
- **Restart to apply:** offered when settings change while the hotspot is running.

### Running in the background

- A foreground service (`connectedDevice`) with a live notification, a Stop action, and wake and Wi-Fi locks.
- If the framework drops the group, the app recreates it automatically.
- A shortcut to the battery-optimization settings.

### Privacy and automation

- **Zero friction:** no account, no ads, no tracking. Settings and lifetime usage are stored on the device (SQLite KV through Jotai `atomWithStorage`).
- **Deep links:** `unlimited://start` and `unlimited://stop`, for shortcuts and automation apps.

## 6.0.1: USB Tether

- A `usb` transport that runs the proxy engine with no Wi-Fi Direct group.
- The engine already accepts loopback clients, so `adb forward tcp:8000 tcp:8000` works today while the hotspot is on.
- A small desktop helper (macOS/Windows) that sets up the forward and the system proxy automatically.

## 6.0.2: Connect to a Hotspot (client mode)

- Join another phone's Wi-Fi Direct network from Android and route **all apps** through its proxy, using `VpnService` with a userspace TCP stack. This removes the "app ignores proxy" limitation for Android guests.

## 6.0.3: Bluetooth Mode

- An RFCOMM (SPP) transport into the same proxy engine, for computers without Wi-Fi.

## 6.0.4: Classic Wi-Fi Hotspot

- A `LocalOnlyHotspot` fallback for devices whose Wi-Fi Direct stack is unreliable.

## Cross-cutting backlog

- Quick Settings tile and a home-screen widget: one-tap on and off.
- Disconnect a device with `WifiP2pManager.removeClient` (API 33+), plus per-device data caps.
- WPA3/R2 compatibility mode and the 6 GHz band (API 36 `setPccModeConnectionType`, `GROUP_OWNER_BAND_6GHZ`).
- A SOCKS5 listener in the engine, so desktop clients can route all traffic.
- Android 17 (targetSdk 37): the `ACCESS_LOCAL_NETWORK` runtime permission for inbound LAN connections.
- "Hide tether usage" research. Header normalization is possible without root; TTL changes are not.
