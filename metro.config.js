const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = withNativewind(getDefaultConfig(__dirname));

// NativeWind 5 rc.1 swaps `react-native` for its own components module, which loses
// AssetRegistry on RN 0.88 and breaks expo-asset (fonts, images). Asset code gets the real one.
const ASSET_PACKAGES = /[\\/]node_modules[\\/](expo-asset|expo-font|expo-image)[\\/]/;
const nativewindResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "react-native" && ASSET_PACKAGES.test(context.originModulePath)) {
    return context.resolveRequest(context, moduleName, platform);
  }
  return nativewindResolve(context, moduleName, platform);
};

// Rive animations are bundled assets
config.resolver.assetExts.push("riv");

module.exports = config;
