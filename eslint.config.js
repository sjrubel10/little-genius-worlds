const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
module.exports = defineConfig([expo, { files: ['scripts/**', 'tests/e2e/**', '*.config.js'], languageOptions: { globals: { Buffer: 'readonly', __dirname: 'readonly', process: 'readonly', document: 'readonly', location: 'readonly' } } }, { rules: { 'import/no-named-as-default-member': 'off' } }, { ignores: ['dist/*', 'public/*', 'node_modules/*', '.expo/*'] }]);
