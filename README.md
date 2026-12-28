# Unlimited 6.0.0 (Ilimitado)

Share your Android phone's mobile data with any device, no root and no account. 6.0.0 ships the **Wi-Fi Direct Hotspot**. The phone becomes a Wi-Fi Direct group owner and runs a local HTTP/HTTPS proxy that guests use to reach the internet.

```
 laptop / tablet / TV ──Wi-Fi Direct──▶ phone 192.168.49.1 ──proxy :8000──▶ mobile data ──▶ internet
           (proxy or PAC: http://192.168.49.1:8000)
```

It works as a drop-in for devices already set up for PdaNet 5.x: same subnet, port 8000 and PAC URL. Unlimited is an independent project and is not affiliated with June Fabrics or PdaNet.

## Features (6.0.0)

**Hotspot**
- One switch starts the hotspot and shows everything a guest needs: Wi-Fi name, password, the proxy address, and the automatic-proxy (PAC) URL. Each has a copy button.
- A Wi-Fi join QR code, so guests don't have to type the password.
- You can change the network name, password and band (2.4 GHz, 5 GHz or Auto).

**While it runs**
- The device list shows each device's type, IP, upload/download and active connections, with live throughput and uptime.
- The idle timer can turn the hotspot off after 2, 10 or 60 minutes without devices, or never.
- You can choose IPv4-first or IPv6-first, and change the proxy port.
- A foreground notification has a Stop action. The hotspot keeps working with the screen off, and recovers if Android drops the Wi-Fi Direct group.

**Setup and automation**
- Step-by-step connection guides for iPhone/iPad, Mac, Windows, Android, Chromebook and Linux, filled in with your live values.
- Deep links: `unlimited://start` and `unlimited://stop`.

**Privacy**
- No login, no ads, no tracking. Everything is stored on the device.

See [ROADMAP.md](ROADMAP.md) for 6.0.1+ (USB Tether, client mode, Bluetooth, and more).

## Architecture

Domain-driven, functional (factories and closures, no classes in TS), and hexagonal:

```
src/
  app/              expo-router screens (thin: compose UI + state)
  core/             shared kernel: Result, Brand, formatting, app identity
  domain/           pure business rules, no React/Expo imports
    tethering/      Session state machine, clients & traffic, errors→remedies, TetherTransport port, catalog
    wifi-direct/    NetworkName / Passphrase value objects, HotspotConfig, join QR payload
    proxy/          ProxyPort, idle timer, IP priority, PAC URL
  application/      use cases: makeStartTethering / makeStopTethering (validate → permissions → transport)
  infrastructure/   adapters: native transport + mappers (anti-corruption), registry, permissions, KV storage
  state/            Jotai atoms: persisted settings, per-transport session/stats atoms, action atoms
  ui/               Expo UI (Jetpack Compose) components, strings, icons, hooks
  composition.ts    composition root: the only file that knows concrete adapters
modules/tether/     local Expo module (Kotlin)
  proxy/            pure-JVM HTTP/HTTPS + SOCKS5 proxy engine + client registry (unit tested)
  wifidirect/       WifiP2pManager group owner: create / observe / recover / remove
  core/             runtime state (StateFlow), notifications, locks
  TetherService     foreground service: lifecycle under a mutex, idle timer, stats ticker
  TetherModule      JS API: startWifiDirect, stop, getState/getStats, events
```

**Patterns:**
- Ports and adapters (`TetherTransport`), strategy and registry (one adapter per transport).
- A state machine as a discriminated union (`Session`).
- Observer: native events feed Jotai `onMount`.
- Smart constructors and branded value objects, `Result` instead of exceptions, and dependency injection through closures.
- One atom factory (`createTransportAtoms`) that every transport reuses.

## Develop

Requirements: Node 22+, JDK 17, Android SDK (compileSdk 37), and a device with Android 10 or later.

```bash
npm install
npx expo prebuild -p android
npx expo run:android            # debug build + Metro
```

Checks:

```bash
npx tsc --noEmit && npx expo lint
npm test                                                 # domain + mapper tests (Jest)
cd android && ./gradlew :tether:testDebugUnitTest        # proxy engine tests (JVM)
```

Local release APK: `cd android && ./gradlew assembleRelease` (signed with the debug key unless the signing variables below are set).

## Languages

The UI follows the phone's language, including Android's per-app language setting. English and Spanish are supported, and the app is labeled "Unlimited" or "Ilimitado".

- [`expo-localization`](https://docs.expo.dev/versions/latest/sdk/localization/) supplies the language (`getLocales()`), and its config plugin declares `en`/`es` to Android.
- JS copy lives in `src/ui/i18n/en.ts` (the shape) and `src/ui/i18n/es.ts`, typed `Strings`, so a missing key fails the build.
- The app name comes from `locales/*.json`, and notification text from `modules/tether/android/src/main/res/values*/strings.xml`.
- If the language changes while the app is open, the app reloads.

## Releases and over-the-air updates

- **Every merged pull request** runs `.github/workflows/release.yml`. It checks, builds a signed APK (arm64 + armv7), and publishes it to [GitHub Releases](https://github.com/binnicordova/unlimited/releases) as `vX.Y.Z-build.N`. The `versionCode` grows with the build number, so each APK installs over the previous one.
- **Signing:** CI reads the upload keystore from the repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. The `plugins/with-release-signing.js` config plugin wires them into Gradle during prebuild. Keep a backup of the keystore: without it, future APKs cannot update installed ones.
- **Expo Updates:** `app.config.ts` turns on [`expo-updates`](https://docs.expo.dev/versions/latest/sdk/updates/) (channel `production`, runtime = native fingerprint) once `app.json` has an EAS project id. When an `EXPO_TOKEN` secret exists, the release workflow also publishes the JS as an update. Installed builds with the same native fingerprint download it in the background and offer a restart.
- Pull requests run `.github/workflows/ci.yml`: typecheck, lint, Jest and the JVM proxy tests.

## How guests connect

### Cato and other VPNs that use Wi-Fi directly

**Keep Wi-Fi Direct on if the proxy is your only internet access.** Switching hotspots disconnects every guest. The VPN screen cannot stop Wi-Fi Direct and hides the settings shortcut while a session is active or changing.

1. Only with a backup connection and Wi-Fi Direct off, save your current network and proxy settings. In Unlimited, choose **Hotspot for VPNs** → **Open hotspot settings**.
2. Enable Android's Wi-Fi hotspot. Use the name and password shown by Android, not the Unlimited QR code. This requires a plan that allows tethering and may incur data charges.
3. On the Mac, stop `tun2proxy`, join the Android hotspot and use automatic IP and DNS. Remove only proxy/PAC settings you added for Unlimited. Leave managed network settings in place.
4. Check internet access on the new network before trying Cato. If it works, connect Cato and confirm it stays connected for at least two minutes, sent and received byte counts increase, and an authorized resource opens.

**To restore access:** turn off Android’s mobile hotspot, restart Wi-Fi Direct in Unlimited, rejoin its network, and restore the saved settings and the automatic proxy URL shown by Unlimited.

Android routes the traffic and controls this hotspot. Turn it off in Android Settings, not with Unlimited's Wi-Fi Direct switch. On Android 16+ Unlimited can display Wi-Fi tethering status, not internet or VPN reachability. If the carrier blocks tethering, this option cannot provide a route.

### Wi-Fi Direct with the Unlimited proxy

1. Join the Wi-Fi network shown in the app, or scan the QR code.
2. Set the device's proxy to **Automatic** with `http://192.168.49.1:8000`, or **Manual** `192.168.49.1` port `8000`.

Browsers and most apps follow the system proxy. For apps that ignore it, see the desktop setup below or the Android client mode planned for 6.0.2.

### SOCKS5 for TCP and UDP

The same port accepts SOCKS5 `CONNECT` for TCP and `UDP ASSOCIATE` for UDP. Like the HTTP proxy, it accepts local clients without authentication. Use it only on a trusted network. SOCKS5 fragmentation (`FRAG != 0`) is not supported.

For apps that follow the Mac's routing table, the SOCKS5 relay can carry UDP as well as TCP. Cato's VPN traffic stayed on the physical Wi-Fi interface in our tests, so use the Android hotspot instructions above for Cato. For other apps, stop any existing [tun2proxy](https://github.com/tun2proxy/tun2proxy) instance and start it in SOCKS5 mode. Adjust the address, port and Wi-Fi Direct subnet if needed:

```bash
sudo tun2proxy-bin --setup --proxy socks5://192.168.49.1:8000 --dns over-tcp --bypass 192.168.49.0/24
```

Keep this terminal open and connect the VPN. The subnet exclusion keeps the phone and its UDP relay reachable over Wi-Fi Direct. VPN clients that bind to the physical interface or replace the tunnel routes may still fail. Press Ctrl+C to stop tun2proxy.

## License

MIT
