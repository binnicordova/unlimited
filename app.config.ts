import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic layer over app.json:
 * - CI passes BUILD_NUMBER so every release APK gets a higher versionCode (in-place upgrades).
 * - Expo Updates turns on once app.json has an EAS project id (`eas init`).
 *   The default fingerprint preset ignores version fields, so build numbers never break OTA compatibility.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId: string | undefined = config.extra?.eas?.projectId;
  const buildNumber = Number(process.env.BUILD_NUMBER ?? 0) || 0;
  return {
    ...config,
    name: config.name ?? 'Unlimited',
    slug: config.slug ?? 'unlimited',
    android: { ...config.android, versionCode: (config.android?.versionCode ?? 600) + buildNumber },
    runtimeVersion: { policy: 'fingerprint' },
    updates: projectId
      ? {
          url: `https://u.expo.dev/${projectId}`,
          requestHeaders: { 'expo-channel-name': process.env.UPDATES_CHANNEL ?? 'production' },
          checkAutomatically: 'ON_LOAD',
          fallbackToCacheTimeout: 0,
        }
      : { enabled: false },
  };
};
