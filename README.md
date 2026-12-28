# Unlimited 6.0.0 (Ilimitado)

Share your Android phone's mobile data with any device, no root and no account. The **Wi-Fi Direct Hotspot** runs a local HTTP/HTTPS and SOCKS5 proxy that guests use to reach the internet.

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

### 1. Connect with Wi-Fi Direct

Join the network shown in Unlimited or scan its QR code. On the joining device, set the proxy to **Automatic** using the PAC URL, or **Manual** using the host and port shown in Unlimited. The defaults are `http://192.168.49.1:8000` and `192.168.49.1` port `8000`. Open a website to check connectivity. If your apps work, you're done.

### 2. Want the full Unlimited experience? Install ProxyBridge (optional)

Some apps ignore the system proxy or need UDP. **Keep Wi-Fi Direct and your working proxy settings on.** Install [ProxyBridge](https://proxybridge.interceptsuite.com/download/) on the **joining device**, not the phone sharing the connection.

In ProxyBridge, add a **SOCKS5** proxy with the same host and port as step 1. Leave credentials blank. Use only a trusted network: the proxy does not require authentication. On desktops, use **Proxy → Proxy Settings → Add** and **Proxy → Proxy Rules → Add**. On mobile, use **Proxies** and **Rules**.

| Guest OS | Install and configure |
| --- | --- |
| [macOS](https://proxybridge.interceptsuite.com/docs/installation-macos/) | Run the `.pkg`. Approve the network extension in System Settings and allow the network configuration. Add a rule for the app's bundle ID, choose TCP, UDP or both, and set **Action** to your SOCKS5 proxy. For Cato, see below. |
| [Windows](https://proxybridge.interceptsuite.com/docs/installation-windows/) | Run the `.exe` installer as administrator. In **Applications**, choose the target `.exe`, select its protocol and set **Action** to your proxy. |
| [Linux](https://proxybridge.interceptsuite.com/docs/installation-linux/) | Check kernel, BTF and cgroup v2 support. Verify and extract the release for your CPU, run `sudo ./setup.sh`, then launch `ProxyBridgeGUI` as your user. Enter the case-sensitive process name, select its protocol and set **Action** to your proxy. |
| [Android](https://proxybridge.interceptsuite.com/docs/installation-android/) | Follow the Google Play testing instructions. Choose only the apps you need in **Apps**, set **Default action** to **Proxy**, then enable **Status** and approve the VPN prompt. |
| [iPhone / iPad](https://proxybridge.interceptsuite.com/docs/installation-ios/) | Install via the official TestFlight invitation. Keep the default **Direct**, add a destination rule with action **Proxy**, then enable **Status** and approve the VPN prompt. Rules match destinations, not apps. |
| Chromebook, TVs, consoles | No native ProxyBridge setup documented. Use step 1 for apps that honor the system proxy. |

Reopen the selected app and check **Connections** on desktop. On mobile, ProxyBridge uses the device's VPN connection and may replace an existing VPN. The Cato configuration below is for macOS only. To return to basic access, disable the rule or stop ProxyBridge, not Wi-Fi Direct.

#### Cato on macOS

With the ProxyBridge installer above, quit its GUI and run this from the repository root. First edit the [example profile](examples/cato-wifi-direct.pbprofile) if your host or port differs. Approve the extension and network configuration if prompted.

```bash
/Applications/ProxyBridge.app/Contents/MacOS/ProxyBridge --cli --profile - < examples/cato-wifi-direct.pbprofile
```

The profile routes only **UDP** from `com.catonetworks.mac.CatoClient.CatoClientSysExtension` through Unlimited. ProxyBridge DNS is off. Keep the terminal open, connect Cato and check that bytes increase in both directions with `scutil --nc statistics "Cato Networks VPN"`. Press Ctrl+C to stop the profile. This worked with Cato 6.6.0 and ProxyBridge 4.3.0 on macOS 14.3.1.

Unlimited supports SOCKS5 `CONNECT` for TCP and `UDP ASSOCIATE` for UDP on the existing port. SOCKS5 fragmentation (`FRAG != 0`) is not supported.

## License

MIT
