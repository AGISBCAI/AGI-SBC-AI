const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite ওয়েব বিল্ডের জন্য wasm সাপোর্ট
config.resolver.assetExts.push('wasm');

// SharedArrayBuffer সাপোর্টের জন্য COEP ও COOP হেডার
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return middleware(req, res, next);
  };
};

module.exports = config;
