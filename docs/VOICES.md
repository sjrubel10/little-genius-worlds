# Recorded voices

Every language has recordings, so the app sounds the same and correct on every device, without internet. A text with no recording is read by the device's own voice; the app picks the device voice of the right language by name.

| What | Source | Licence |
| --- | --- | --- |
| Words of all four languages | Native speakers on [Lingua Libre](https://lingualibre.org) (Wikimedia Commons). Lists: `scripts/voices/lingualibre-<lang>.json`; the speakers used are in `src/content/voice-credits.json` and on the parent's About page | CC0 / CC BY / CC BY-SA |
| Bengali sentences, poem lines, story pages | Bengali VITS voice by mobassir94 ([comprehensive-bangla-tts](https://github.com/mobassir94/comprehensive-bangla-tts)), run with sherpa-onnx | Apache 2.0 |
| English and Hindi letters, sentences, poems, stories and words nobody recorded | [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (af_heart, hf_alpha), run with sherpa-onnx | Apache 2.0 |
| Arabic sentences | The device's voice: no freely licensed Arabic voice model was found (the free Piper voices are non-commercial or have no licence for their data) | — |

Every take is checked by a speech recogniser (Vosk zipformer for Bengali, Whisper small for the others); takes it did not understand well enough are left out, and so are people's recordings in English, Arabic and Hindi that it cannot follow. The texts left out are listed in `voice-cache/rejected-<lang>.txt`. A native speaker should still listen to all of them before release. For Hindi and Arabic the check folds together sounds Whisper small mixes up (aspiration, retroflex and emphatic consonants, vowel length).

What the last build bundled (texts with a recording / all texts):

| Language | Native speakers | Voice model | Device voice | Size |
| --- | --- | --- | --- | --- |
| Bengali | 370 in all, people and VITS | | 93 | 2.2 MB |
| English | 242 | 265 | 15 | 2.8 MB |
| Hindi | 128 | 138 | 251 | 1.7 MB |
| Arabic | 110 | — | 315 | 0.5 MB |

## Making the recordings

Wikimedia stops anonymous bulk downloads, so run these on your computer, with your own contact.

```powershell
cd D:\MovedFromC\Desktop\little-genius-worlds
$env:VOICE_CONTACT="your-email@example.com"
node scripts/voices/find.mjs en       # bn, en, ar or hi; lists the language's files once, then matches the words
node scripts/voices/download.mjs en   # one file every 5 seconds; can be stopped and restarted
node scripts/voices/speak.mjs en      # en and hi only: the Kokoro takes (see the top of the file for its setup)
node scripts/voices/build.mjs en      # checks every take; writes src/assets/voice/en and the app's list
```

The models go in `voice-cache/models` (see the top of `build.mjs`). Kokoro needs sherpa-onnx 1.13 in `voice-cache/tools` (`npm install sherpa-onnx-node@1.13.8` there): version 2 no longer turns text into sounds for it.
