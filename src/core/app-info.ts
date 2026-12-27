import Constants from 'expo-constants';

/**
 * Single place for product identity. Rename the product here and in app.json
 * (name/slug/scheme/package); nothing else in the codebase hardcodes it.
 */
export const APP_INFO = {
  name: 'Unlimited',
  /** Suffix of generated Wi-Fi Direct names: DIRECT-xy-<model>-<suffix>. */
  ssidSuffix: 'Unlimited',
  version: Constants.expoConfig?.version ?? '6.0.0',
  repositoryUrl: 'https://github.com/binnicordova/unlimited',
} as const;
