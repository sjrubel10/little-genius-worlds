# Recorded voices

Bengali has recordings, so it sounds the same and correct on every device, without internet. Other texts use the device's own voice.

| What | Source | Licence |
| --- | --- | --- |
| Bengali words and letters | Native speakers on [Lingua Libre](https://lingualibre.org) (Wikimedia Commons), mainly Titodutta and Tahmid. List: `scripts/voices/lingualibre-bn.json` | CC0 |
| Bengali sentences, poem lines, story pages | Bengali VITS voice by mobassir94 ([comprehensive-bangla-tts](https://github.com/mobassir94/comprehensive-bangla-tts)), run with sherpa-onnx | Apache 2.0 |

Every model recording was checked by a Bengali speech recogniser (Vosk zipformer); takes it did not understand well enough were left out. Current build: 194 native-speaker recordings, 36 from the voice model, 72 texts left to the device voice, about 1.5 MB. A native speaker should still listen to all of them before release.

## Adding the remaining word recordings

At the moment 10 of the 184 word recordings are in the app. Wikimedia stops anonymous bulk downloads, so download them on your computer, with your own contact:

```powershell
cd D:\MovedFromC\Desktop\little-genius-worlds
$env:VOICE_CONTACT="your-email@example.com"
node scripts/voices/download.mjs   # about 15 minutes; can be stopped and restarted
node scripts/voices/build.mjs      # needs the two models in voice-cache/models, see the top of the file
```
