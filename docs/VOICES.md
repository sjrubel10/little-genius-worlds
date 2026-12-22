# Recorded voices

Bengali has recordings, so it sounds the same and correct on every device, without internet. Other texts use the device's own voice.

| What | Source | Licence |
| --- | --- | --- |
| Bengali words and letters | Native speakers on [Lingua Libre](https://lingualibre.org) (Wikimedia Commons): Titodutta, Tahmid, Symoum Syfullah Priyo, Galpadattya (CC0); Yahya (11 words, CC BY-SA 4.0, credited on the parent's About page). List: `scripts/voices/lingualibre-bn.json` | CC0 / CC BY-SA 4.0 |
| Bengali sentences, poem lines, story pages | Bengali VITS voice by mobassir94 ([comprehensive-bangla-tts](https://github.com/mobassir94/comprehensive-bangla-tts)), run with sherpa-onnx | Apache 2.0 |

Every model recording was checked by a Bengali speech recogniser (Vosk zipformer); takes it did not understand well enough were left out. Current build: 313 native-speaker recordings, 57 from the voice model, 93 texts left to the device voice, about 2.2 MB. A native speaker should still listen to all of them before release.

## Adding word recordings

Wikimedia stops anonymous bulk downloads, so run these on your computer, with your own contact. `find.mjs` looks for recordings of new words and adds them to the list; `download.mjs` fetches the files.

```powershell
cd D:\MovedFromC\Desktop\little-genius-worlds
$env:VOICE_CONTACT="your-email@example.com"
node scripts/voices/find.mjs       # a few minutes; only freely licensed files
node scripts/voices/download.mjs   # one file every 5 seconds; can be stopped and restarted
node scripts/voices/build.mjs      # needs the two models in voice-cache/models, see the top of the file
```
