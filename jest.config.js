/** Two projects, so the fast logic tests can run without loading React Native. */
module.exports = {
  projects: [
    {
      displayName: 'core', testEnvironment: 'node', testMatch: ['<rootDir>/tests/core/**/*.test.ts'],
      transform: { '\\.[jt]sx?$': ['babel-jest', { caller: { name: 'metro', bundler: 'metro', platform: 'ios' } }] },
    },
    {
      displayName: 'ui', preset: 'jest-expo', resolver: 'react-native-reanimated/jest/resolver', testMatch: ['<rootDir>/tests/ui/**/*.test.tsx'], setupFiles: ['<rootDir>/tests/ui/setup.ts'],
      transformIgnorePatterns: ['/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|standard-navigation|@react-navigation|@shopify/react-native-skia|lottie-react-native|firebase|@firebase|zustand|i18next|react-i18next))'],
    },
  ],
};
