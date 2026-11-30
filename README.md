# tiny-voca-latam

**Tiny Latin American Spanish text-to-speech that runs in your browser.**
4.5M parameters, no server, no account. Built on [tiny-voca](https://github.com/n4ze3m/tiny-voca)
and the Spanish model [tiny-voca-es](https://huggingface.co/marcosmaceo/tiny-voca-es).

[Español](README.es.md) · **Demo: <https://lutheraninstitute.github.io/tiny-voca-latam/web/>** · [Roadmap](ROADMAP.md) ·
**Voice lab: [record](https://lutheraninstitute.github.io/tiny-voca-latam/lab/grabar/) · [how it works](lab/README.md)**

> L:// Instituto Luterano Latinoamericano · #opensourceware · *Make something agents want.*

## What it is

There was no Latin American tiny-voca. The open Spanish model, tiny-voca-es, was trained on
Castilian Spanish (Madrid and Valladolid voices, with *distinción*: "hacemos" read with θ).
tiny-voca-latam keeps that model and changes what it is told to say:

| rule | change | example |
| --- | --- | --- |
| seseo | θ → s | ha**c**emos, **z**apato, **c**inco |
| yeísmo | ʎ → ʝ | ca**ll**e, **ll**ave |
| lexicon | Mesoamerican *x* | Oaxaca → wa'xaka, Texas → 'texas, Xalapa, Xela → 'ʃela, Mixco → 'miʃko |

The rules run on eSpeak NG 1.52.0 phonemes (the exact version the model was trained with), and
every phone they produce is already in the model's 61-symbol inventory. The model never gets an
id it does not know.

```
"Hola, ¿cómo estás? Hoy hacemos un mundo."
es-ES : o l a , ¿ k o m o  e s t a s ? oɪ  a θ e m o s  u n  m u n d o .
es-419: o l a , ¿ k o m o  e s t a s ? oɪ  a s e m o s  u n  m u n d o .
```

## De novo voices · æ-F1 and æ-M1

Two **synthetic voices that belong to no person**, made without recording or cloning anyone
(*Ninguna voz se clona sin permiso de la persona*). They come only from what is already inside
tiny-voca-es: its two built-in voices, F2 and M2, which were themselves designed from text
descriptions (Qwen3-TTS VoiceDesign) and are not recordings of real people (see the model card).

| voice | recipe (`voices/denovo/`) | median pitch | nearest built-in, speaker similarity\* | Whisper-base CER\*\* |
| --- | --- | ---: | ---: | ---: |
| **æ-F1 · voz de novo (mujer)** | [`ae-F1.json`](voices/denovo/ae-F1.json): 0.75 F2 + 0.25 M2, frame offset 2.0, seed 312 | 224 Hz | F2 0.785 (0.807 pitch-matched) | 0.093 |
| **æ-M1 · voz de novo (hombre)** | [`ae-M1.json`](voices/denovo/ae-M1.json): 0.25 F2 + 0.75 M2, frame offset 1.9, seed 412, speed 0.95 | 121 Hz | M2 0.769 (0.798 pitch-matched) | 0.090 |

\* resemblyzer (GE2E) cosine over 6 sentences; F2 vs M2 = 0.59, the same voice rendered twice ≈ 0.99; near-duplicate
threshold 0.85 (a judgment call). \*\* F2 0.048, M2 0.032 on the same sentences. **Nobody has listened to them by ear yet.**

**How.** The model picks a speaker from two embedding tables, `model.voices.weight` (phoneme encoder) and
`model.frame_voices.weight` (frame-level pitch/energy/waveform stack), 2 × 192 each. A de novo voice is one more row in
each: a weighted blend of the F2 and M2 rows, plus, in the frame table, an offset along a direction orthogonal to both
(seeded, so it is reproducible). [`tools/denovo.py`](tools/denovo.py) builds the rows, checks them and writes the recipe
JSON with the rows and their SHA-256. The browser ([`web/denovo.js`](web/denovo.js)) appends the two rows to the pinned,
SHA-256-verified model in memory, so **no new model file is downloaded or redistributed**; Node does the same.

```bash
python tools/denovo.py build && python tools/denovo.py check   # rows regenerate; frame rows far from F2/M2
python tools/denovo.py audio                                   # speaker-similarity + Whisper guardrail (CPU)
node tools/render.mjs --voice ae-F1 --text "¿A qué hora sale la camioneta para Xela?" --out xela.wav
```

**License.** The rows are derived from tiny-voca-es weights (Apache-2.0); the recipes and code are GPL-3.0-or-later.
Rename them freely; "æ-F1" / "æ-M1" are working names.

## Honest limits

- **Phase 1 = Madrid-trained voices with a LATAM pronunciation map.** The sounds are Latin
  American; the intonation, rhythm and timbre are still the Spanish voices the model learned.
  It is not a Mexican or Guatemalan voice yet.
- True LATAM voices (Mexico, Central America incl. Guatemala, neutral LATAM) are
  [phase 2](ROADMAP.md): **not trained yet**. Phase 2 now has a **$0 path**: the [voice lab](lab/README.md)
  records consented voices in the browser and trains on Kaggle's free GPU (weeks of free quota, not hours).
- Rare phones (ʃ in Xela, Mixco) were seldom in the Castilian training data and may sound weaker.
- The browser demo downloads ~22 MB the first time (model from Hugging Face, ONNX Runtime from
  jsDelivr), only after you tap **Activar voz**. Text never leaves your device.

## Use it

**Browser:** open the [demo](https://lutheraninstitute.github.io/tiny-voca-latam/web/), tap
*Activar voz*, type, *Hablar*. Switch **es-419 / es-ES** to hear the difference.

**In your page:**

```js
import { createEspeak } from "./web/espeak/espeak.js";
import { phonemize } from "./web/latam.js";

const espeak = await createEspeak("./web/espeak/");
const phones = phonemize("Hoy hacemos un mundo.", espeak.phonemize, { accent: "es-419" });
// phones.ids / phones.stress → tiny-voca-es ONNX inputs `tokens` / `stress` (see web/worker.js)
```

**Node CLI and tests** (renders WAVs with the same WASM eSpeak and onnxruntime-node):

```bash
cd tools && npm install
npm test                       # inventory, no-θ, lexicon, renders F2/M2 × es-ES/es-419, æ-F1/æ-M1
node render.mjs --text "Vamos de Oaxaca a Xela." --voice M2 --accent es-419 --out xela.wav
node render.mjs --samples ../samples
```

**æ LAB voice:** see [`integrations/ae-voice/`](integrations/ae-voice/) for the `lang=es` adapter.

**Lend your voice (phase 2):** [lab/grabar](https://lutheraninstitute.github.io/tiny-voca-latam/lab/grabar/) records one
sentence at a time in your browser, with a consent screen and a license you choose (CC0 or CC BY-SA 4.0), and exports a zip.
Nothing is uploaded. *Ninguna voz se clona sin permiso de la persona.* Training: [`lab/kaggle/`](lab/kaggle/).

## Layout

```
web/            browser demo (GitHub Pages): index.html, worker.js, latam.js, model.js, denovo.js
voices/denovo/  de novo voice recipes æ-F1, æ-M1 (rows + SHA-256; built by tools/denovo.py)
web/espeak/     eSpeak NG 1.52.0 WebAssembly (GPL-3.0, vendored)
web/vendor/     tiny-voca-es front end, sentence splitter, player (Apache-2.0, vendored)
tools/          Node CLI + tests; denovo.py (de novo voices, Python, CPU)
integrations/   ae-voice adapter
lab/            phase 2 at $0: grabar/ (browser recorder + CC0 prompts), kaggle/ (training notebook)
phase2/         LATAM voices plan (paid synthetic-teacher route): voices.json draft, scripts skeleton (not run)
```

## Verified (2026-11-29)

- Model files match their pinned SHA-256; the model's symbol table equals the front end's (61).
- WASM eSpeak NG output is byte-identical to native `espeak-ng` 1.52.0 on the test corpus.
- es-419 output for the reference sentence contains no θ; corpus has no θ, no ʎ, no out-of-range ids.
- F2 and M2 render the reference sentence in both accents (non-silent, finite audio).
- æ-F1 and æ-M1 (2026-11-30): rows regenerate bit-exactly; Python, Node and headless Chromium renders have the same
  length and correlate ≈ 0.98 (the model draws noise inside the graph, so renders are never bit-identical).

## Credits

- **tiny-voca** by Muhammed Nazeem ([n4ze3m](https://github.com/n4ze3m/tiny-voca)), Apache-2.0: the architecture and recipe.
- **tiny-voca-es** by [marcosmaceo](https://huggingface.co/marcosmaceo/tiny-voca-es) /
  [stdevMac](https://github.com/stdevMac/tiny-voca), Apache-2.0: the Spanish model, front end and eSpeak WASM build.
- **eSpeak NG** ([espeak-ng](https://github.com/espeak-ng/espeak-ng)), GPL-3.0-or-later.
- ONNX Runtime (MIT). Mozilla Common Voice sentences (CC0) in `lab/grabar/frases.txt`.
- Phase 2 lab training data (downloaded by the notebook, not in this repo): OpenSLR SLR61/71/72/73/75 by Google, CC BY-SA 4.0.

Not affiliated with or endorsed by any of them. See [NOTICE.md](NOTICE.md).

## License

GPL-3.0-or-later ([LICENSE](LICENSE)), because the demo ships eSpeak NG compiled to WebAssembly.
Vendored Apache-2.0 files keep their license; the model is Apache-2.0 and is not redistributed here.

## Citation

```bibtex
@software{mendez_tiny_voca_latam_2026,
  author  = {Méndez, Yael},
  title   = {tiny-voca-latam: tiny Latin American Spanish TTS in the browser},
  year    = {2026},
  url     = {https://github.com/LutheranInstitute/tiny-voca-latam},
  note    = {Instituto Luterano Latinoamericano. Built on tiny-voca (n4ze3m) and tiny-voca-es (marcosmaceo / stdevMac).}
}
```

Please also cite [tiny-voca](https://github.com/n4ze3m/tiny-voca) and
[tiny-voca-es](https://github.com/stdevMac/tiny-voca/blob/main/CITATION.cff).
