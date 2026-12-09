const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const sharedDir = path.resolve(__dirname, '../shared');

const config = {
  watchFolders: [sharedDir],
  resolver: {
    resolveRequest: (context, moduleName, platform) => {
      if (moduleName.startsWith('@shared/')) {
        return context.resolveRequest(context, path.join(sharedDir, moduleName.slice('@shared/'.length)), platform);
      }
      const isPackage = !moduleName.startsWith('.') && !path.isAbsolute(moduleName);
      if (isPackage && context.originModulePath.startsWith(sharedDir + path.sep)) {
        return context.resolveRequest({ ...context, originModulePath: path.join(__dirname, 'index.js') }, moduleName, platform);
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
