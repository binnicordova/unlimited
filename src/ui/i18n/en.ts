import type { IdleTimeout, IpPreference } from '@/domain/proxy/proxy-settings';
import type { Remedy, TetherErrorCode } from '@/domain/tethering/errors';
import type { SessionStatus, StopReason } from '@/domain/tethering/session';
import type { DeviceKind } from '@/domain/tethering/traffic';
import type { TransportKind } from '@/domain/tethering/transport';
import type { Band } from '@/domain/wifi-direct/hotspot-config';
import type { NetworkNameError } from '@/domain/wifi-direct/network-name';
import type { PassphraseError } from '@/domain/wifi-direct/passphrase';
import type { GuideContext, GuideId } from '@/ui/connect-guides';

/** English copy: the source of truth for the shape every other language must match. */
export const en = {
  appName: 'Unlimited',
  common: {
    copy: 'Copy',
    copied: (what: string) => `${what} copied`,
    show: 'Show',
    hide: 'Hide',
    back: 'Back',
  },
  home: {
    hotspotTitle: 'WiFi Direct Hotspot',
    status: {
      idle: 'Off · tap to share your connection',
      starting: 'Starting…',
      running: 'On · sharing your connection',
      stopping: 'Stopping…',
      failed: 'Could not start',
    } satisfies Record<SessionStatus, string>,
    wifiName: 'Wi-Fi name',
    password: 'Password',
    proxy: 'Proxy (manual)',
    pac: 'Proxy (automatic)',
    showQr: 'Show join QR',
    hideQr: 'Hide QR',
    qrHint: 'Scan with a phone camera to join the Wi-Fi, then set the proxy.',
    settingsChanged: 'Settings changed while the hotspot is on.',
    restart: 'Restart to apply',
    updateReady: 'A new version is ready.',
    updateRestart: 'Restart',
    devices: (n: number) => (n === 1 ? '1 connected device' : `${n} connected devices`),
    noDevices: 'No devices yet. Join the Wi-Fi above, then set the proxy.',
    joinedNoTraffic: (n: number) =>
      n === 1 ? '1 device joined the Wi-Fi but is not using the proxy yet.' : `${n} devices joined the Wi-Fi but are not using the proxy yet.`,
    traffic: 'Traffic',
    download: 'Download',
    upload: 'Upload',
    uptime: 'Uptime',
    sessionTotal: 'This session',
    settingsRow: 'Change WiFi name / password',
    settingsRowHint: 'Network, band, proxy port, idle timer',
    connectRow: 'How to connect a device',
    connectRowHint: 'iPhone, iPad, Mac, Windows, Android, Chromebook, Linux',
    comingNext: 'Coming next',
    planned: (release: string) => `Planned · ${release}`,
    lifetime: (data: string, sessions: number) => `Shared ${data} in ${sessions} ${sessions === 1 ? 'session' : 'sessions'}`,
    stopped: {
      user: 'Hotspot turned off.',
      idleTimeout: 'Hotspot turned off by the idle timer.',
      wifiDisabled: 'Hotspot turned off because Wi-Fi was turned off.',
      groupLost: 'The Wi-Fi Direct network was lost and could not be restored.',
      system: 'Android stopped the hotspot. Allow background activity to keep it running.',
    } satisfies Record<StopReason, string>,
  },
  errors: {
    title: {
      UNSUPPORTED: 'Wi-Fi Direct not available',
      PERMISSION_DENIED: 'Permission needed',
      WIFI_DISABLED: 'Wi-Fi is off',
      P2P_BUSY: 'Wi-Fi Direct is in use',
      PORT_IN_USE: 'Proxy port in use',
      GROUP_CREATE_FAILED: 'Could not create the network',
      START_TIMEOUT: 'Took too long to start',
      UNKNOWN: 'Something went wrong',
    } satisfies Record<TetherErrorCode, string>,
    remedy: {
      grantPermission: 'Allow',
      enableWifi: 'Turn on Wi-Fi',
      stopOtherHotspot: 'Try again',
      changePort: 'Change port',
      retry: 'Try again',
      none: 'OK',
    } satisfies Record<Remedy, string>,
    message: {
      UNSUPPORTED: 'This phone does not support Wi-Fi Direct.',
      PERMISSION_DENIED: 'Allow “Nearby devices” so the hotspot can be created.',
      WIFI_DISABLED: 'Turn on Wi-Fi to host a Wi-Fi Direct hotspot.',
      P2P_BUSY: 'Another app (for example PdaNet) is already using Wi-Fi Direct. Turn it off there, then try again.',
      PORT_IN_USE: 'The proxy port is already in use. Another hotspot app may be running, or pick another port.',
      GROUP_CREATE_FAILED: 'Android could not create the Wi-Fi Direct network. Try again, or switch the band to Auto.',
      START_TIMEOUT: 'The hotspot took too long to start. Try again.',
      UNKNOWN: 'The hotspot could not start. Try again.',
    } satisfies Record<TetherErrorCode, string>,
    invalidConfig: 'Fix the hotspot settings first.',
    openSettings: 'Open settings',
  },
  settings: {
    title: 'Hotspot settings',
    network: 'Wi-Fi Direct network',
    networkName: 'Network name',
    networkNameHint: 'Must start with DIRECT-xy (x, y = letters or digits). Up to 32 bytes.',
    password: 'Password',
    passwordHint: '8–63 characters.',
    generate: 'Generate',
    band: 'Band',
    bands: { auto: 'Auto', '2.4': '2.4 GHz', '5': '5 GHz' } satisfies Record<Band, string>,
    bandHint: '5 GHz is faster; 2.4 GHz reaches older devices and goes through walls better.',
    proxy: 'Proxy',
    port: 'Proxy port',
    portHint: '1024–65535. 8000 matches devices set up for PdaNet 5.x.',
    portInvalid: 'Enter a port between 1024 and 65535.',
    ipPreference: 'Address priority',
    ipPreferences: { ipv4: 'IPv4 first', ipv6: 'IPv6 first' } satisfies Record<IpPreference, string>,
    power: 'Power',
    idleTimer: 'Turn off when idle',
    idleTimers: { 2: '2 min', 10: '10 min', 60: '60 min', 0: 'Never' } satisfies Record<IdleTimeout, string>,
    idleHint: 'Stops the hotspot after this long with no device connected.',
    battery: 'Keep running in the background',
    batteryOk: 'Allowed: Android will not pause the hotspot',
    batteryAsk: 'Recommended: let the hotspot run with the screen off',
    reset: 'Restore defaults',
    nameErrors: {
      empty: 'Enter a network name.',
      prefix: 'Must start with DIRECT- followed by two letters or digits.',
      tooLong: 'Too long: 32 bytes maximum.',
      invalidCharacters: 'Remove control characters.',
    } satisfies Record<NetworkNameError, string>,
    passwordErrors: {
      tooShort: 'At least 8 characters.',
      tooLong: '63 characters maximum.',
      invalidCharacters: 'Use plain letters, digits and symbols (ASCII).',
    } satisfies Record<PassphraseError, string>,
  },
  connect: {
    title: 'Connect a device',
    intro:
      'Devices join the phone’s Wi-Fi Direct network and reach the internet through its proxy. Browsers and most apps follow the proxy setting.',
    basic: '1. Connect with Wi-Fi Direct',
    optional: '2. Want the full Unlimited experience? (Optional)',
    when: 'If an app ignores the system proxy, keep Wi-Fi Direct on and install ProxyBridge on the device joining this network.',
    socks: ({ proxyHost, proxyPort }: GuideContext) =>
      `Add a SOCKS5 proxy: host ${proxyHost}, port ${proxyPort}. Leave username and password blank. Save.`,
    basicOnly: 'No native ProxyBridge setup for this platform. Only apps that use the system proxy will connect.',
  },
  about: {
    title: 'About',
    privacy: 'No account, no ads, no tracking. Settings and usage stay on this phone.',
    roadmap: 'Release plan',
    source: 'Source code',
    available: 'Available',
    shared: 'Shared',
    sessions: 'Sessions',
    time: 'Time',
  },
  transports: {
    wifiDirect: { title: 'WiFi Direct Hotspot', summary: 'Share mobile data over Wi-Fi Direct with any device' },
    usb: { title: 'USB Tether', summary: 'Share with a computer over a USB cable' },
    hotspotClient: { title: 'Connect to a Hotspot', summary: 'Get online through another Android device' },
    bluetooth: { title: 'Bluetooth Mode', summary: 'Share with a computer over Bluetooth' },
    wifiHotspot: { title: 'Classic Wi-Fi Hotspot', summary: 'Local-only hotspot fallback on supported models' },
  } satisfies Record<TransportKind, { title: string; summary: string }>,
  guides: {
    ios: {
      title: 'iPhone / iPad',
      proxyBridge: {
        install: 'On iOS 16+, use the TestFlight invitation on the official site, then open Proxies.',
        rule: 'In Rules, keep Direct as the default and send the desired destination to your proxy. Turn on Status and approve the VPN. This can replace an active VPN.',
      },
      steps: (c: GuideContext) => [
        `Settings › Wi-Fi › join “${c.networkName}” with the password “${c.passphrase}”.`,
        'Tap ⓘ next to the network › Configure Proxy › Automatic.',
        `URL: ${c.pacUrl} › Save. (Or Manual: server ${c.proxyHost}, port ${c.proxyPort}.)`,
        'Open Safari to check the connection.',
      ],
    },
    mac: {
      title: 'Mac',
      proxyBridge: {
        install: 'Install the macOS .pkg, approve its network extension and configuration, then open Proxy › Proxy Settings › Add.',
        rule: 'In Proxy › Proxy Rules, choose the app and set Action to your proxy. For Cato, use com.catonetworks.mac.CatoClient.CatoClientSysExtension, UDP only, with ProxyBridge DNS off. Save and reconnect the app.',
      },
      steps: (c: GuideContext) => [
        `Join the Wi-Fi network “${c.networkName}” with the password “${c.passphrase}”.`,
        'System Settings › Wi-Fi › Details… next to the network › Proxies.',
        `Turn on “Automatic proxy configuration” with URL ${c.pacUrl} › OK.`,
        `Or turn on “Web proxy (HTTP)” and “Secure web proxy (HTTPS)” with ${c.proxyHost} port ${c.proxyPort}.`,
      ],
    },
    windows: {
      title: 'Windows',
      proxyBridge: {
        install: 'Run the Windows installer as administrator. Open Proxy › Proxy Settings › Add.',
        rule: 'In Proxy › Proxy Rules › Add, select the app’s .exe. Choose TCP, UDP or both, set Action to your proxy and save. Reopen the app and check Connections.',
      },
      steps: (c: GuideContext) => [
        `Join the Wi-Fi network “${c.networkName}” with the password “${c.passphrase}”.`,
        'Settings › Network & internet › Proxy.',
        `“Use setup script” › Edit › turn on, script address ${c.pacUrl} › Save.`,
        `Or “Manual proxy setup”: address ${c.proxyHost}, port ${c.proxyPort}. Turn it off when you leave.`,
      ],
    },
    android: {
      title: 'Android',
      proxyBridge: {
        install: 'On the other Android device (10+), follow the Google Play testing instructions, then open Proxies.',
        rule: 'In Apps, select only the apps you need. Set Rules › Default action to Proxy. Turn on Status and approve the VPN. This can replace an active VPN.',
      },
      steps: (c: GuideContext) => [
        `Join the Wi-Fi network “${c.networkName}” with the password “${c.passphrase}”. Tip: scan the join QR on this phone with the other phone’s camera.`,
        'Long-press the network › Modify network (or ⚙ › Advanced) › Proxy.',
        `Choose “Proxy Auto-Config” with ${c.pacUrl}, or “Manual” with host ${c.proxyHost} and port ${c.proxyPort}.`,
      ],
    },
    chromeos: {
      title: 'Chromebook',
      proxyBridge: null,
      steps: (c: GuideContext) => [
        `Join the Wi-Fi network “${c.networkName}” with the password “${c.passphrase}”.`,
        'Settings › Network › Wi-Fi › the network › Proxy.',
        `“Automatic proxy configuration” with ${c.pacUrl}, or “Manual” with ${c.proxyHost}:${c.proxyPort}.`,
      ],
    },
    linux: {
      title: 'Linux',
      proxyBridge: {
        install: 'Install the Linux release for your CPU using setup.sh as root. Open ProxyBridgeGUI › Proxy › Proxy Settings › Add.',
        rule: 'In Proxy › Proxy Rules › Add, enter the exact process name (case-sensitive). Choose TCP, UDP or both, set Action to your proxy and save. Restart the app and check Connections.',
      },
      steps: (c: GuideContext) => [
        `Join the Wi-Fi network “${c.networkName}” with the password “${c.passphrase}”.`,
        `Set the HTTP and HTTPS proxy to ${c.proxyHost} port ${c.proxyPort} in the device's network settings.`,
        `Linux shell: export http_proxy=http://${c.proxyHost}:${c.proxyPort} https_proxy=http://${c.proxyHost}:${c.proxyPort}`,
      ],
    },
    other: {
      title: 'TVs and consoles',
      proxyBridge: null,
      steps: (c: GuideContext) => [
        `Join “${c.networkName}” with the password “${c.passphrase}”.`,
        `If supported, set the HTTP and HTTPS proxy to ${c.proxyHost}, port ${c.proxyPort}.`,
      ],
    },
  } satisfies Record<GuideId, {
    title: string;
    steps: (c: GuideContext) => string[];
    proxyBridge: { install: string; rule: string } | null;
  }>,
  deviceKinds: {
    iphone: 'iPhone',
    ipad: 'iPad',
    mac: 'Mac',
    apple: 'Apple device',
    windows: 'Windows PC',
    android: 'Android',
    chromeos: 'Chromebook',
    linux: 'Linux',
    unknown: 'Device',
  } satisfies Record<DeviceKind, string>,
};

export type Strings = typeof en;
