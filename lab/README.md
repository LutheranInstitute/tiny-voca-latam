# voice lab · tiny-voca-latam

**A $0 path to open Latin American voices.** Record in your browser, train on Kaggle's free GPU, publish an ONNX model with
its SHA-256. No server of our own, no rented GPU, no spend.

[Español](README.es.md) (main version) · **Record: <https://lutheraninstitute.github.io/tiny-voca-latam/lab/grabar/>** ·
Notebook: [`kaggle/tiny-voca-latam-train.ipynb`](kaggle/tiny-voca-latam-train.ipynb) · [Roadmap](../ROADMAP.md)

> **Ninguna voz se clona sin permiso de la persona.** No voice is cloned without that person's permission.

## End to end

1. **Record.** [`lab/grabar/`](grabar/) (Spanish UI) shows one sentence at a time, records 48 kHz mono 16-bit WAV, trims
   silence, warns on clipping, low level and background noise, and keeps everything **in your browser only** (IndexedDB).
   Export gives a zip with `wavs/`, `metadata.csv` (`file|text|speaker_id|accent|duration`) and `consent.json`. The page makes
   no request outside its own site (enforced by its Content-Security-Policy). Keys: Space record/stop, P play, R redo,
   → next, ← previous, S skip, E export.
2. **Prompts.** [`lab/grabar/frases.txt`](grabar/frases.txt): 1,500 Mozilla Common Voice sentences (CC0, 4–15 words, no
   *vosotros*, all pronounceable by the `es-419` front end) plus 147 questions and exclamations written for this project with
   ¿¡ and Mesoamerican vocabulary, also CC0. Picked by [`frases.py`](grabar/frases.py) (fixed seed). Some Common Voice
   sentences use Spain idioms; skip them with **S**.
3. **Train.** The notebook builds eSpeak NG **1.52.0**, installs [stdevMac/tiny-voca](https://github.com/stdevMac/tiny-voca)
   (Spanish fork of [n4ze3m/tiny-voca](https://github.com/n4ze3m/tiny-voca)) pinned at `a4bf2bd`, applies this repo's `es-419`
   patch (seseo + yeísmo) and the `web/latam.js` lexicon, then runs upstream's real commands: `tiny_voca.prepare`,
   `tiny_voca.annotate`, `scripts/check_annotations.py`, `tiny_voca.train --resume`, `tiny_voca.export`.
4. **Chain sessions.** Kaggle stops at 12 h. Training saves `last.pt` before that (upstream `--max-seconds`,
   `--deadline-file`). Save the version, attach its output as the next session's input, run all again: finished stages are
   skipped and training resumes.
5. **Publish.** The notebook writes `tiny-voca-latam.onnx` + `.json`, `SHA256SUMS`, `LICENSE-DATA.txt` and one sample per
   voice; pin the Hugging Face revision and SHA-256 in `web/model.js`, as in phase 1.

`MODE="a"`: OpenSLR SLR71/72/73/75 (Chile, Colombia, Peru, Venezuela) multi-dialect pretraining; SLR61 (Argentina) is off by
default because its *sheísmo* (ll/y = ʃ) disagrees with the `es-419` front end. `MODE="b"`: your consented recordings,
fine-tuned from `runs/latam-a/last.pt` with `--init-from … --new-data`. `MODE="ab"`: both from scratch. Mexico and Guatemala
are not in OpenSLR; those voices come from consented recordings. Voice slots `voz-1`…`voz-4` are reserved at the first run,
because the speaker list is part of the model configuration.

## Consent

The recorder requires an alias, accent (MX, GT, other LATAM), voice, a **license chosen by the speaker** (CC0 1.0 or
CC BY-SA 4.0) and an explicit consent checkbox; the exact text accepted is stored in `consent.json`. The notebook refuses any
zip without `consent_given: true`. OpenSLR speakers released their recordings under CC BY-SA 4.0 for speech research, not as
explicit permission to publish their voice as a synthetic voice, so here their voices are **pretraining only** and are not
published as selectable voices.

## Data licenses

| data | license | consequence |
| --- | --- | --- |
| prompts, part A | CC0-1.0 (Mozilla Common Voice) | none |
| prompts, part B | CC0-1.0 (L://) | none |
| OpenSLR SLR61/71/72/73/75 (Google) | CC BY-SA 4.0 | **share-alike**: release weights trained on it under CC BY-SA 4.0, attributing Google/OpenSLR |
| `lab/grabar` recordings | CC0-1.0 or CC BY-SA 4.0, per speaker | any CC BY-SA recording makes the weights CC BY-SA 4.0 too |
| models the notebook downloads | Whisper `small` via faster-whisper (MIT), `facebook/wav2vec2-lv-60-espeak-cv-ft` (Apache-2.0) | used, not redistributed |

Whether weights are a derivative of their training audio is legally unsettled; this lab takes the conservative reading.

## Time, honestly

Not yet measured on a T4. Upstream's Spanish run: 104k + 20k steps at ~0.5–0.7 s/step on an RTX 4000 Ada (an RTX 4090 is about
twice as fast). A T4 is much slower than either; assume ~1–2.5 s/step, so **~30–75 GPU hours** of training alone, plus
several hours of pitch extraction, Whisper screening and alignment. With ~30 free GPU hours a week (check your own quota) and
one T4 used (upstream does not split training across the second card), **expect weeks of free quota, not hours**: roughly
2–5 weeks for pretraining, then the fine-tune. Upstream used ~12 h of audio per voice; ~2 h (all 1,647 prompts) per speaker is
a starting goal, not a rule.

## What was tested

- **Recorder:** headless Chromium with a fake microphone on the live Pages URL: consent, two sentences, export; the zip holds
  valid WAVs (48 kHz mono 16-bit), `metadata.csv` and `consent.json`; zero off-site requests. Not tested with a real human
  voice, Safari or phones.
- **Notebook:** JSON validated with nbformat. On CPU with `TVL_DRY_RUN=1`: eSpeak NG 1.52.0 + `es-419` patch + upstream
  `a4bf2bd`; 10 real SLR71 clips read by HTTP range; Whisper screening; `prepare`; `annotate`; 4 training steps, a second
  "session" with `--resume`, and the `MODE="b"` `--init-from --new-data` branch; ONNX export with SHA-256. **Not tested:**
  Kaggle install, GPU, the adversarial phase (starts at step 8,000), full downloads, speed, voice quality.
