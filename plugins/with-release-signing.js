const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Signs release builds with the upload keystore when CI provides it, so every release APK
 * carries the same signature and installs over the previous one. Without the variables
 * (local builds) release falls back to the debug key, exactly like the default template.
 *
 * Env: ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD
 */
const SIGNING = `
        release {
            if (System.getenv('ANDROID_KEYSTORE_PATH')) {
                storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
                storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('ANDROID_KEY_ALIAS')
                keyPassword System.getenv('ANDROID_KEY_PASSWORD')
            }
        }`;

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (mod) => {
    let gradle = mod.modResults.contents;
    if (gradle.includes("System.getenv('ANDROID_KEYSTORE_PATH')")) return mod;
    gradle = gradle.replace(/signingConfigs \{\n/, (m) => `${m}${SIGNING.slice(1)}\n`);
    gradle = gradle.replace(
      /(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/,
      "$1signingConfig System.getenv('ANDROID_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug",
    );
    if (!gradle.includes('signingConfigs.release : signingConfigs.debug')) {
      throw new Error('with-release-signing: could not find the release signingConfig in app/build.gradle');
    }
    mod.modResults.contents = gradle;
    return mod;
  });

module.exports = withReleaseSigning;
