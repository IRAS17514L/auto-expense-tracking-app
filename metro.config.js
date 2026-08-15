const fs = require('node:fs');
const path = require('node:path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const localNodeModules = path.resolve(__dirname, 'node_modules');
const physicalNodeModules = fs.realpathSync.native(localNodeModules);
const usesLinkedDependencies =
  physicalNodeModules.toLowerCase() !== localNodeModules.toLowerCase();

const config = usesLinkedDependencies
  ? {
      // Git worktrees reuse the audited dependency install through a local
      // junction. Metro needs the physical directory in its explicit roots;
      // Node and TypeScript already resolve the same junction transparently.
      watchFolders: [physicalNodeModules],
      resolver: {
        nodeModulesPaths: [localNodeModules, physicalNodeModules],
      },
    }
  : {};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
