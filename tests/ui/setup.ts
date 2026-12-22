jest.mock('../../src/services/audio', () => ({
  play: jest.fn(), say: jest.fn(async () => true), hush: jest.fn(), initAudio: jest.fn(), onVoiceMissing: jest.fn(), audioPrefs: { effects: true, voice: true },
}));
jest.mock('../../src/services/firebase', () => ({
  cloudConfigured: false, watchParent: jest.fn(), gatewayFor: jest.fn(), logoutParent: jest.fn(), confirmPassword: jest.fn(),
}));
jest.mock('../../src/database', () => ({ getRepo: jest.fn(), openRepository: jest.fn() }));
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));
