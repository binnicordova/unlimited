import { RNHostView } from '@expo/ui/jetpack-compose';
import QRCode from 'qrcode-generator';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// Encode as UTF-8 (the library's default keeps only the low byte of each UTF-16 unit).
const utf8 = new TextEncoder();
QRCode.stringToBytes = (s: string) => Array.from(utf8.encode(s));

const QUIET_ZONE = 2;

/** One SVG path for all dark modules: cheap to render, crisp at any size. */
const qrPath = (payload: string) => {
  const qr = QRCode(0, 'M');
  qr.addData(payload);
  qr.make();
  const count = qr.getModuleCount();
  let d = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) d += `M${col + QUIET_ZONE},${row + QUIET_ZONE}h1v1h-1z`;
    }
  }
  return { d, size: count + QUIET_ZONE * 2 };
};

/** Wi-Fi join QR code; always dark-on-white so every camera can read it. */
export function JoinQr({ payload, size = 220 }: { payload: string; size?: number }) {
  const { d, size: modules } = useMemo(() => qrPath(payload), [payload]);
  return (
    <RNHostView matchContents>
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 8 }}>
        <Svg width={size} height={size} viewBox={`0 0 ${modules} ${modules}`}>
          <Path d={d} fill="#000000" />
        </Svg>
      </View>
    </RNHostView>
  );
}
