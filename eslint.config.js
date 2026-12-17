// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // the copied cinx-web code is linted in cinx-web
    ignores: ['dist/*', 'src/shared/api/**', 'src/shared/types/**'],
  },
]);
