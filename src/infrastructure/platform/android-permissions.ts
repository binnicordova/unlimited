import { Linking, type Permission, PermissionsAndroid, Platform } from 'react-native';

import { err, ok } from '@/core/result';
import { tetherError } from '@/domain/tethering/errors';
import type { PermissionGateway } from '@/domain/tethering/ports';
import type { TransportKind } from '@/domain/tethering/transport';

const { PERMISSIONS, RESULTS } = PermissionsAndroid;

type Needs = { required: Permission[]; optional: Permission[] };

const needsFor = (kind: TransportKind, sdk: number): Needs => {
  switch (kind) {
    case 'wifiDirect':
      return sdk >= 33
        ? { required: [PERMISSIONS.NEARBY_WIFI_DEVICES], optional: [PERMISSIONS.POST_NOTIFICATIONS] }
        : { required: [PERMISSIONS.ACCESS_FINE_LOCATION], optional: [] };
    default:
      return { required: [], optional: sdk >= 33 ? [PERMISSIONS.POST_NOTIFICATIONS] : [] };
  }
};

/**
 * Asks only for what the transport needs, only when the user starts it.
 * If Android will no longer show the prompt, it opens the app's settings page instead.
 */
export const createAndroidPermissionGateway = (): PermissionGateway => ({
  async ensure(kind) {
    if (Platform.OS !== 'android') return ok(undefined);
    const { required, optional } = needsFor(kind, Number(Platform.Version));
    const results = await PermissionsAndroid.requestMultiple([...required, ...optional]);
    const denied = required.filter((p) => results[p] !== RESULTS.GRANTED);
    if (denied.length === 0) return ok(undefined);
    const blocked = denied.some((p) => results[p] === RESULTS.NEVER_ASK_AGAIN);
    if (blocked) await Linking.openSettings();
    return err(
      tetherError(
        'PERMISSION_DENIED',
        blocked
          ? 'Allow "Nearby devices" in Settings › Permissions, then turn the hotspot on again.'
          : 'The hotspot needs the "Nearby devices" permission to create a Wi-Fi Direct network.',
      ),
    );
  },
});
