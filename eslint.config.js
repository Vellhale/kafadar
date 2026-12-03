// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // supabase/functions Deno'da çalışır (npm: içe aktarmaları, Deno küresel nesnesi)
    ignores: ['dist/*', 'supabase/functions/*'],
  },
]);
