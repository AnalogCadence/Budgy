const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

// Let Android rotate and resize while keeping Expo's iPhone orientation intact.
module.exports = function withAndroidResizable(config) {
  return withAndroidManifest(config, (result) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(result.modResults);
    activity.$['android:screenOrientation'] = 'unspecified';
    activity.$['android:resizeableActivity'] = 'true';
    return result;
  });
};
