/**
 * Android's speech engine drops a full language tag like "hi-IN" and falls back to the phone's own
 * language, which cannot read Hindi or Arabic letters: those words were silent.
 */
import { Platform } from 'react-native';

// Texts with no bundled recording, so the device voice is used.

jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn(async () => undefined) }));
jest.mock('expo-speech', () => ({
  VoiceQuality: { Default: 'Default', Enhanced: 'Enhanced' },
  stop: jest.fn(async () => undefined),
  getAvailableVoicesAsync: jest.fn(async () => [
    { identifier: 'en-us-x-iol-local', name: 'en', quality: 'Default', language: 'en-US' },
    { identifier: 'hi-in-x-hid-network', name: 'hi net', quality: 'Enhanced', language: 'hi-IN' },
    { identifier: 'hi-in-x-hia-local', name: 'hi', quality: 'Default', language: 'hi-IN' },
    { identifier: 'ar-xa-x-arc-local', name: 'ar', quality: 'Default', language: 'ar' },
  ]),
  speak: jest.fn((_text: string, o: { onDone: () => void }) => o.onDone()),
}));

const Speech = jest.requireMock('expo-speech');
const audio: typeof import('../../src/services/audio') = jest.requireActual('../../src/services/audio');

beforeEach(() => jest.clearAllMocks());

test('on Android the engine gets the bare language and a voice that speaks it, offline first', async () => {
  Platform.OS = 'android';
  await expect(audio.say('यह वाक्य रिकॉर्ड नहीं है', 'hi')).resolves.toBe(true);
  expect(Speech.speak).toHaveBeenCalledWith('यह वाक्य रिकॉर्ड नहीं है', expect.objectContaining({ language: 'hi', voice: 'hi-in-x-hia-local' }));
  await audio.say('هذه جملة غير مسجلة', 'ar');
  expect(Speech.speak).toHaveBeenLastCalledWith('هذه جملة غير مسجلة', expect.objectContaining({ language: 'ar', voice: 'ar-xa-x-arc-local' }));
});

test('iOS keeps the full tag', async () => {
  Platform.OS = 'ios';
  await audio.say('This sentence has no recording', 'en');
  expect(Speech.speak).toHaveBeenCalledWith('This sentence has no recording', expect.objectContaining({ language: 'en-US', voice: 'en-us-x-iol-local' }));
});

test('a language with no voice on the phone is reported, not spoken', async () => {
  Speech.getAvailableVoicesAsync.mockResolvedValueOnce([{ identifier: 'en', name: 'en', quality: 'Default', language: 'en-US' }]);
  const missing = jest.fn();
  audio.onVoiceMissing(missing);
  await expect(audio.say('মাছ ধরা', 'bn')).resolves.toBe(false);
  expect(missing).toHaveBeenCalledWith('bn');
  expect(Speech.speak).not.toHaveBeenCalled();
});
