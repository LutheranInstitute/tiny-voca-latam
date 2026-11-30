# Roadmap

## Phase 1 · shipped · LATAM pronunciation on the existing Spanish model

- The released [tiny-voca-es](https://huggingface.co/marcosmaceo/tiny-voca-es) model
  (4.5M parameters, voices F2 and M2, trained on Castilian es-ES phonemes) runs in the browser.
- `web/latam.js` adds the `es-419` accent: seseo (θ → s), yeísmo (ʎ → ʝ) and a small
  lexicon of Mesoamerican place names (Oaxaca, Texas, Xalapa, Xela, Mixco, Xocomil, Ximena).
- Every phone it emits is in the model's 61-symbol inventory. Tests check it (`tools/test.mjs`).
- **Limit:** pronunciation is Latin American; prosody and timbre are still the Madrid and
  Valladolid voices the model was trained on.

## Phase 1.5 · shipped (2026-11-30) · de novo voices æ-F1 and æ-M1

- Two synthetic voices that belong to no person, made from the model's own built-in synthetic voices (F2, M2):
  blended embedding rows plus a seeded orthogonal offset in the frame table, with prosody (pitch_shift, pitch_range, speed)
  in the recipe. `tools/denovo.py` builds and checks them; `web/denovo.js` appends the rows to the pinned model at run time.
- Guardrail: frame rows far from F2/M2 (cosine ≤ 0.39); speaker similarity on renders 0.77–0.81 against the nearest
  built-in voice, also when pitch-matched (threshold 0.85); Whisper-base CER 0.09 (built-ins 0.03–0.05).
- **Open:** a native listener from Mexico and one from Guatemala should hear both before they are called finished;
  intonation and accent are still the Castilian-trained model's (phase 1 limits apply). Rename freely.
- English tiny-voca was not used: it is not pinned in this repo, and its speaker embeddings come from a separate
  training run, so they do not share a space with tiny-voca-es.

## Phase 2 · not trained yet · native LATAM voices

> **Status: not trained yet. Phase 2 now has a $0 path** (approved by Yael, 2026-11-29): the
> [voice lab](lab/README.md). Nothing has been trained, generated or rented so far.

### $0 path · the voice lab (`lab/`)

| step | where | status |
| --- | --- | --- |
| record consented voices, one sentence at a time, in the browser; export a zip (WAV 48 kHz + `metadata.csv` + `consent.json`) | [`lab/grabar/`](lab/grabar/) · [live](https://lutheraninstitute.github.io/tiny-voca-latam/lab/grabar/) | **shipped**, tested headless with a fake mic |
| 1,647 prompts: 1,500 Common Voice (CC0) + 147 Mesoamerican questions/exclamations (CC0) | [`lab/grabar/frases.txt`](lab/grabar/frases.txt) | **shipped** |
| Kaggle notebook (free T4, 12 h sessions chained with `--resume`): OpenSLR SLR71/72/73/75 pretraining and/or consented recordings → Whisper screening → features → alignment → training → ONNX + SHA-256 | [`lab/kaggle/`](lab/kaggle/) | **shipped**, CPU dry run only; never run on a GPU |
| 2a · OpenSLR multi-dialect pretraining (`MODE="a"`) | Kaggle | to run · expect **weeks** of free quota, not hours |
| 2b · record 1–2 speakers each from Mexico and Guatemala; fine-tune (`MODE="b"`) | lab/grabar + Kaggle | to record |
| 2c · native listeners, Whisper WER, Hugging Face release, pin in `web/model.js` | | after 2b |

Rules: *Ninguna voz se clona sin permiso de la persona.* OpenSLR voices are pretraining only and are not published as
selectable voices. Weights trained on OpenSLR (CC BY-SA 4.0) or on CC BY-SA recordings are released under CC BY-SA 4.0.

### Evaluated and set aside · Piper `es_MX-ald` (2026-11-29)

A ready-made native Mexican male voice, Piper's [`es_MX-ald-medium`](https://huggingface.co/rhasspy/piper-voices/tree/7d1912925c997866f80a3948d2122926c87a6058/es/es_MX/ald/medium),
was tested and **is not used**, by Yael's decision: *Ninguna voz se clona sin permiso de la persona.*
Its dataset, [rmcpantoja/Ald_Mexican_Spanish_speech_dataset](https://huggingface.co/datasets/rmcpantoja/Ald_Mexican_Spanish_speech_dataset)
(Unlicense, "Speaker: Aldo", 535 clips, 1:33:15), does not document the speaker's consent, and Piper's own
[COMMERCIAL_USE.md](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) lists it under
"datasets whose uploader may not hold the rights" (the recordings look like vlog audio). A public question about it is
[still unanswered](https://huggingface.co/datasets/rmcpantoja/Ald_Mexican_Spanish_speech_dataset/discussions/3).
Not shipped, not used for fine-tuning. The native Mexican voice will be our own, recorded with consent in `lab/grabar`.

### Paid route (optional, not approved) · synthetic teacher voices

The plan below spends money on a rented GPU and needs Yael's explicit go-ahead first. It stays as an alternative.

### Goal

Train new tiny-voca checkpoints whose *voices* are Latin American, not only their phonemes:

| id | voice | region | phonemes |
| --- | --- | --- | --- |
| `MX-F` | woman, ~30 | Mexico City (Chilango, educated, neutral register) | es-419 |
| `GT-M` | man, ~40 | Guatemala City (Central American) | es-419 |
| `LA-F` | woman, ~35 | "neutral" Latin American (dubbing / newsreader register) | es-419 |
| `LA-M` | man, ~45 | "neutral" Latin American | es-419 |

Descriptions (in Spanish, as the teacher reads them) are in [`phase2/voices.json`](phase2/voices.json).

### Recipe (the tiny-voca recipe, unchanged where possible)

Upstream: [n4ze3m/tiny-voca](https://github.com/n4ze3m/tiny-voca) (English) and
[stdevMac/tiny-voca](https://github.com/stdevMac/tiny-voca) (Spanish runbook: `docs/training-es.md`).

1. **Text.** Mozilla Common Voice Spanish sentences (CC0-1.0: `sentence-collector.txt`,
   `wiki.es.txt`) plus LATAM templates: numbers, money in pesos and quetzales, dates, Mexican
   and Central American place and family names, usted/ustedes forms (no vosotros).
   Every script must pass the es-419 front end with no unknown phonemes.
2. **Voices.** Qwen3-TTS **VoiceDesign** (`Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign`) designs one
   reference clip per voice from the Spanish descriptions in `phase2/voices.json`
   (fixed seeds, reproducible). A native listener from each region approves each reference
   before anything else runs.
3. **Teacher audio.** Qwen3-TTS 1.7B Base clones the approved references and reads every script
   with every voice: **~20 h of synthetic speech** in total.
4. **Screening.** Whisper transcribes every clip; clips above 15 % normalized WER are retried once,
   then dropped (upstream rule).
5. **Front end.** Train on the `es-419` accent (seseo + yeísmo), added to
   `tiny_voca.languages.spanish.ACCENTS`, so the model *learns* LATAM phonemes. eSpeak NG stays at
   1.52.0. The 61-symbol inventory stays append-only, so one front end serves all checkpoints.
6. **Train.** tiny-voca 4.5M, `speakers = ("MX-F", "GT-M")` first. Upstream English: about
   **8 h of training on one RTX 4090**, total reported cost **~$9.56**. The Spanish run used the
   same card: 24.5 h screened audio, 142k steps.
7. **Export** ONNX, publish to Hugging Face under the Instituto's account with SHA256SUMS,
   pin the revision in `web/model.js`.

### Budget (estimate, not a quote)

| step | card | hours | cost |
| --- | --- | --- | --- |
| voice design, 4 voices | 1 GPU ≥ 16 GB | 0.3 | < $1 |
| teacher audio ~20 h + Whisper | RTX 4090 | 6–10 | $3–6 |
| alignment + features | RTX 4090 | 2–4 | $1–2 |
| training (~8 h) | RTX 4090 | 8–10 | $4–6 |
| re-runs | | | ~$5 |
| **total** | | | **~$10–20** |

Phase 2a trains two voices (`MX-F`, `GT-M`), mirroring the two-voice upstream run. Phase 2b
adds the neutral pair once 2a is validated by ear.

### Acceptance (before any release)

- A native listener from Mexico and one from Guatemala rate every voice; no release without both.
- Whisper WER on a held-out LATAM test set ≤ the es-ES model's on its own test set.
- No θ, no ʎ in any training token (test).
- Model card states where every voice comes from: synthetic teacher voices, or real people who recorded with
  `lab/grabar` consent (alias, license), plus the OpenSLR pretraining data.

### Scripts

[`phase2/scripts/`](phase2/scripts/) holds the skeleton. Every script refuses to run on a GPU
host unless `TVL_GO_AHEAD=yes` is set, so nobody rents or spends by accident.

## Phase 3 · ideas

- Lip-sync visemes for the æ LAB avatar from the model's `durations` output.
- Quantized (int8) ONNX for phones; WebGPU path.
- Portuguese (pt-BR) for the Instituto's Brazilian students.
