# tiny-voca-latam

**Tiny Latin American Spanish text-to-speech that runs in your browser.**
4.5M parameters, no server, no account. Built on [tiny-voca](https://github.com/n4ze3m/tiny-voca)
and the Spanish model [tiny-voca-es](https://huggingface.co/marcosmaceo/tiny-voca-es).

[Español](README.es.md) · **Demo: <https://lutheraninstitute.github.io/tiny-voca-latam/web/>** · [Roadmap](ROADMAP.md)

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

## Honest limits

- **Phase 1 = Madrid-trained voices with a LATAM pronunciation map.** The sounds are Latin
  American; the intonation, rhythm and timbre are still the Spanish voices the model learned.
  It is not a Mexican or Guatemalan voice yet.
- True LATAM voices (Mexico, Central America incl. Guatemala, neutral LATAM) are
  [phase 2](ROADMAP.md): planned, **not trained**, and they need a paid GPU run that has not
  been approved yet.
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
npm test                       # inventory, no-θ, lexicon, renders F2/M2 × es-ES/es-419
node render.mjs --text "Vamos de Oaxaca a Xela." --voice M2 --accent es-419 --out xela.wav
node render.mjs --samples ../samples
```

**æ LAB voice:** see [`integrations/ae-voice/`](integrations/ae-voice/) for the `lang=es` adapter.

## Layout

```
web/            browser demo (GitHub Pages): index.html, worker.js, latam.js, model.js
web/espeak/     eSpeak NG 1.52.0 WebAssembly (GPL-3.0, vendored)
web/vendor/     tiny-voca-es front end, sentence splitter, player (Apache-2.0, vendored)
tools/          Node CLI + tests
integrations/   ae-voice adapter
phase2/         LATAM voices plan: voices.json draft, scripts skeleton (not run)
```

## Verified (2026-11-29)

- Model files match their pinned SHA-256; the model's symbol table equals the front end's (61).
- WASM eSpeak NG output is byte-identical to native `espeak-ng` 1.52.0 on the test corpus.
- es-419 output for the reference sentence contains no θ; corpus has no θ, no ʎ, no out-of-range ids.
- F2 and M2 render the reference sentence in both accents (non-silent, finite audio).

## Credits

- **tiny-voca** by Muhammed Nazeem ([n4ze3m](https://github.com/n4ze3m/tiny-voca)), Apache-2.0: the architecture and recipe.
- **tiny-voca-es** by [marcosmaceo](https://huggingface.co/marcosmaceo/tiny-voca-es) /
  [stdevMac](https://github.com/stdevMac/tiny-voca), Apache-2.0: the Spanish model, front end and eSpeak WASM build.
- **eSpeak NG** ([espeak-ng](https://github.com/espeak-ng/espeak-ng)), GPL-3.0-or-later.
- ONNX Runtime (MIT). Mozilla Common Voice sentences (CC0) for phase 2.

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
