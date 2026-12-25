import Android from '@expo/material-symbols/android.xml';
import ArrowBack from '@expo/material-symbols/arrow_back.xml';
import ArrowDownward from '@expo/material-symbols/arrow_downward.xml';
import ArrowUpward from '@expo/material-symbols/arrow_upward.xml';
import BatteryAlert from '@expo/material-symbols/battery_alert.xml';
import BatteryFull from '@expo/material-symbols/battery_charging_full.xml';
import Bluetooth from '@expo/material-symbols/bluetooth.xml';
import Casino from '@expo/material-symbols/casino.xml';
import ChevronRight from '@expo/material-symbols/chevron_right.xml';
import Computer from '@expo/material-symbols/computer.xml';
import ContentCopy from '@expo/material-symbols/content_copy.xml';
import DesktopWindows from '@expo/material-symbols/desktop_windows.xml';
import Devices from '@expo/material-symbols/devices.xml';
import ErrorIcon from '@expo/material-symbols/error.xml';
import Help from '@expo/material-symbols/help.xml';
import Info from '@expo/material-symbols/info.xml';
import LaptopChromebook from '@expo/material-symbols/laptop_chromebook.xml';
import LaptopMac from '@expo/material-symbols/laptop_mac.xml';
import Mobile from '@expo/material-symbols/mobile.xml';
import QrCode from '@expo/material-symbols/qr_code_2.xml';
import Router from '@expo/material-symbols/router.xml';
import Settings from '@expo/material-symbols/settings.xml';
import TabletMac from '@expo/material-symbols/tablet_mac.xml';
import Usb from '@expo/material-symbols/usb.xml';
import Visibility from '@expo/material-symbols/visibility.xml';
import VisibilityOff from '@expo/material-symbols/visibility_off.xml';
import Wifi from '@expo/material-symbols/wifi.xml';
import WifiTethering from '@expo/material-symbols/wifi_tethering.xml';

import type { DeviceKind } from '@/domain/tethering/traffic';
import type { TransportKind } from '@/domain/tethering/transport';

export const icons = {
  arrowBack: ArrowBack,
  arrowDown: ArrowDownward,
  arrowUp: ArrowUpward,
  batteryAlert: BatteryAlert,
  batteryOk: BatteryFull,
  chevronRight: ChevronRight,
  copy: ContentCopy,
  devices: Devices,
  error: ErrorIcon,
  generate: Casino,
  help: Help,
  info: Info,
  qr: QrCode,
  settings: Settings,
  show: Visibility,
  hide: VisibilityOff,
  wifi: Wifi,
  hotspot: WifiTethering,
} as const;

export const deviceIcon: Record<DeviceKind, number> = {
  iphone: Mobile,
  ipad: TabletMac,
  mac: LaptopMac,
  apple: LaptopMac,
  windows: DesktopWindows,
  android: Android,
  chromeos: LaptopChromebook,
  linux: Computer,
  unknown: Devices,
};

export const transportIcon: Record<TransportKind, number> = {
  wifiDirect: WifiTethering,
  usb: Usb,
  hotspotClient: Router,
  bluetooth: Bluetooth,
  wifiHotspot: Wifi,
};
