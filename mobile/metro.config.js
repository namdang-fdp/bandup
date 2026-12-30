const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const site = path.resolve(__dirname, '../frontend');

// The words and the pure calculations are read from the site, see eslint.config.js.
config.watchFolders = [path.join(site, 'messages'), path.join(site, 'src')];
// Those files have no node_modules of their own here.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
