/** Needs the Firebase emulators, so it is not part of `npm test`. Run with `npm run test:cloud`. */
const core = require('./jest.config.js').projects[0];
module.exports = { ...core, displayName: 'cloud', testMatch: ['<rootDir>/tests/cloud/**/*.test.ts'], testTimeout: 20000 };
