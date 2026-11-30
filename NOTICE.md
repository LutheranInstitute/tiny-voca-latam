# NOTICE

**tiny-voca-latam** · Copyright © 2026 Yael Méndez · Instituto Luterano Latinoamericano (L://).
Licensed under the **GNU General Public License v3.0 or later** ([LICENSE](LICENSE)).
The repository is GPL-3.0 because it ships eSpeak NG compiled to WebAssembly, which is GPL-3.0-or-later.

This project is not affiliated with or endorsed by the authors listed below. #opensourceware

## Components

| component | where | license | origin, pinned |
| --- | --- | --- | --- |
| **eSpeak NG 1.52.0**, WebAssembly build (`espeak-ng-core.wasm`, `espeak-ng-core.mjs`, `espeak-ng-data.pack`, `espeak.js`) | `web/espeak/` | GPL-3.0-or-later ([`web/espeak/LICENSE-espeak-ng.txt`](web/espeak/LICENSE-espeak-ng.txt)) | built by stdevMac/tiny-voca `scripts/build_espeak_wasm.sh` from espeak-ng tag `1.52.0`, commit `4870adfa25b1a32b4361592f1be8a40337c58d6c`; copied unmodified from stdevMac/tiny-voca `site/espeak/` at commit `a4bf2bd979fc40b1bd7e34e13c0164db627d14ec` |
| Spanish text front end (`frontend.js`), sentence splitter (`sentences.js`), audio player (`player.js`) | `web/vendor/tiny-voca-es/` | Apache-2.0 ([`web/vendor/tiny-voca-es/LICENSE-Apache-2.0.txt`](web/vendor/tiny-voca-es/LICENSE-Apache-2.0.txt)) | stdevMac/tiny-voca `site/` at commit `a4bf2bd979fc40b1bd7e34e13c0164db627d14ec`, copied unmodified |
| Web worker (`worker.js`) | `web/` | Apache-2.0 original, modifications GPL-3.0-or-later | adapted from stdevMac/tiny-voca `site/worker.js` at `a4bf2bd`; changes listed in the file header |
| **tiny-voca-es** model (`tiny-voca-es.onnx`, `tiny-voca-es.json`) | **not in this repo**; downloaded at run time after a tap | Apache-2.0 | Hugging Face `marcosmaceo/tiny-voca-es`, revision `9898eaef9b245d7a5240156eed919ee1bd2a9b84` |
| De novo voices æ-F1, æ-M1 (embedding rows + recipes) | `voices/denovo/`, built by `tools/denovo.py`, applied by `web/denovo.js` | rows derived from tiny-voca-es weights (Apache-2.0); recipes and code GPL-3.0-or-later | computed from the `model.voices.weight` / `model.frame_voices.weight` rows of F2 and M2 in tiny-voca-es @ `9898eaef…`. F2 and M2 are synthetic voices designed from text (Qwen3-TTS VoiceDesign), not recordings of people; æ-F1 and æ-M1 belong to no person and no voice is cloned |
| tiny-voca architecture and training recipe | used by `lab/kaggle/` (not vendored) | Apache-2.0 | github.com/n4ze3m/tiny-voca |
| ONNX Runtime Web 1.22.0 | loaded from jsDelivr at run time | MIT | `onnxruntime-web@1.22.0` |
| ONNX Runtime Node 1.22.0 | `tools/` dev dependency (npm) | MIT | `onnxruntime-node@1.22.0` |
| Mozilla Common Voice Spanish sentences (1,500 selected) | `lab/grabar/frases.txt` part A | CC0-1.0 | github.com/common-voice/common-voice `server/data/es/sentence-collector.txt` at commit `5bdee4fa8574b393d1dfea48846e945daf63fe61` (blob `9c732048302821f90d3d88de9b7ce197bb0c1ace`); selected by `lab/grabar/frases.py`, text unmodified except Unicode NFC, collapsed double spaces and a final period where none |
| Prompts written for this project (147) | `lab/grabar/frases.txt` part B, `lab/grabar/frases-propias.txt` | CC0-1.0 | L:// Instituto Luterano Latinoamericano |
| OpenSLR SLR61, SLR71, SLR72, SLR73, SLR75 (Google crowdsourced Latin American Spanish speech) | **not in this repo**; downloaded by `lab/kaggle/tiny-voca-latam-train.ipynb` | CC BY-SA 4.0 | openslr.org/61, /71, /72, /73, /75. Share-alike: weights trained on them are released under CC BY-SA 4.0 with attribution |
| Recordings made with `lab/grabar` | **not in this repo**; exported by each speaker | CC0-1.0 or CC BY-SA 4.0, chosen by the speaker in `consent.json` | the speaker |
| tiny-voca (stdevMac fork) code, eSpeak NG 1.52.0 source | **not in this repo**; cloned/built by the notebook | Apache-2.0; GPL-3.0-or-later | stdevMac/tiny-voca `a4bf2bd979fc40b1bd7e34e13c0164db627d14ec`; espeak-ng tag `1.52.0` |
| Whisper `small` (CTranslate2 conversion), wav2vec2 phoneme aligner | **not in this repo**; downloaded at run time by the notebook / upstream | MIT (`Systran/faster-whisper-small`); Apache-2.0 (`facebook/wav2vec2-lv-60-espeak-cv-ft`) | Hugging Face |

## Evaluated, not used

| component | why not |
| --- | --- |
| Piper voice `es_MX-ald-medium` ([rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) @ `7d1912925c997866f80a3948d2122926c87a6058`) and its dataset [rmcpantoja/Ald_Mexican_Spanish_speech_dataset](https://huggingface.co/datasets/rmcpantoja/Ald_Mexican_Spanish_speech_dataset) (Unlicense) | the speaker's consent is not documented; Piper's [COMMERCIAL_USE.md](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) flags the dataset as one "whose uploader may not hold the rights". Nothing from it is in this repo or loaded by the demo. See [ROADMAP](ROADMAP.md). |

## Tools used only to check the de novo voices (not in this repo, not loaded by the demo)

| tool | license | use |
| --- | --- | --- |
| resemblyzer (GE2E speaker encoder) | Apache-2.0 | speaker-similarity guardrail in `tools/denovo.py audio` |
| faster-whisper with Whisper `base` | MIT | intelligibility (CER) check in `tools/denovo.py audio` |
| onnx, onnxruntime, numpy, librosa | Apache-2.0 / MIT / BSD / ISC | building rows, local renders, pitch |

## Pinned SHA-256

Model files (checked by `web/model.js` in the browser and by `tools/` in Node before use):

```
b4a9ca3becb9c7e6138c96ca8f7dceae760ccccf9305fbea9a6990667ff23a6c  tiny-voca-es.onnx   (21,383,998 bytes)
bec46d85ccf80f746f7052c8532c9e74d04c00763831620c47f5442b52afc05f  tiny-voca-es.json
```

De novo voice rows (SHA-256 of the two 192-float rows, little-endian float32, voices table then frame table):

```
f22a0eceaa665e0e041b952b19af38fb86b5422e212dc2b568b385f01a5198e1  voices/denovo/ae-F1.json
8f682df50bdf135dfd233483eda65f857dd7ca3335993b1e5ef22eade33ed244  voices/denovo/ae-M1.json
```

Front-end fingerprint recorded in `tiny-voca-es.json` (es-ES): `54572700c27c1563f4a58567cd3ec1b8b26e14b77ec670bf912b612b9e7623fa`.

Vendored files (as copied from stdevMac/tiny-voca @ `a4bf2bd`):

```
388303d255bd1191ed2c0b606f0ed673c051eccfb6e37c2b8d29941d3f65bfda  web/espeak/espeak-ng-core.wasm
1ae24e0310d577f31416f3113c8b3c6846a13c1f7587e08f7085dfb8ae8d7260  web/espeak/espeak-ng-core.mjs
0b7a4de9ff9b50b4d68aa7c555f0f45b55ae084b3e59018825d4fb4a039e6842  web/espeak/espeak-ng-data.pack
55649396d1c62b9b3104b9bec9276bb7d7b9fa3fafc268bf2970380a3170e129  web/espeak/espeak.js
ba9b1ff1608e096d91c8ad2eee39e70a00559f629c29a945a4d01989c4b34c0a  web/vendor/tiny-voca-es/frontend.js
2786f1d142d145ccd3cf62c3c6756a75f1a0010bd7ecffa8a08af65e05324776  web/vendor/tiny-voca-es/sentences.js
17a2c94e22c02912e3e9b941a4549bc576b043bd7f09391b474669efa34671df  web/vendor/tiny-voca-es/player.js
```

## Corresponding source for eSpeak NG (GPL-3.0 §6)

The WebAssembly files in `web/espeak/` are object code. Their corresponding source is
espeak-ng at tag `1.52.0` (commit `4870adfa25b1a32b4361592f1be8a40337c58d6c`,
<https://github.com/espeak-ng/espeak-ng>) plus `scripts/build_espeak_wasm.sh` in
<https://github.com/stdevMac/tiny-voca> at commit `a4bf2bd979fc40b1bd7e34e13c0164db627d14ec`,
which contains the driver source (`tv_espeak.c`) and every build step. See also
[`web/espeak/README.md`](web/espeak/README.md).
