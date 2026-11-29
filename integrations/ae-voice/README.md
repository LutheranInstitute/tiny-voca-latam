# ae-voice · `lang=es` with tiny-voca-latam

Today the æ LAB voice (`lab/shared/ae-voice.js`) speaks English with tiny-voca
and, for Spanish, falls back (labelled) to the browser's Web Speech voice,
because tiny-voca reads English only. This folder gives it a real on-device
Spanish engine: tiny-voca-es with the LATAM front end from this repo.

> Nothing here has been pushed to the LAB. Apply it there when Yael says so.

## Install

1. Copy this repository's `web/` folder into the LAB as `lab/shared/tiny-voca-latam/`
   (the worker must be same-origin, so it cannot be loaded from GitHub Pages).
2. Copy `ae-voice-es.js` to `lab/shared/ae-voice-es.js`.
3. Load it after `ae-voice.js`:

```html
<script src="/shared/ae-voice.js"></script>
<script src="/shared/ae-voice-es.js"></script>
```

## Route `lang=es` in `ae-voice.js`

In `speak()`, before the non-English fallback (`if (lang !== "en") return fallbackSpeak(...)`):

```js
if (lang === "es" && window.AE_VOICE_ES && AE_VOICE_ES.isReady()) {
  return AE_VOICE_ES.speak(text, {voice: S.voice, accent: opt.accent || "es-419", speed: opt.speed})
    .then(async (r) => {
      if (!r.ok) return fallbackSpeak(text, lang, opt);
      const rc = await receipt({engine: r.engine, voice: r.voice, voice_identity: r.voice_identity, lang: "es",
        accent: r.accent, text_sha256: r.text_sha256, chars: text.length, duration_s: r.duration_s,
        samples: r.pcm.length, sample_rate: r.sample_rate, synth_ms: r.synth_ms, wav_sha256: r.wav_sha256,
        model: r.model, phonemizer: r.phonemizer, action: "TTS://SPEAK", source: opt.source || "page"});
      lastWav = {wav: r.wav, duration_s: r.duration_s, voice: r.voice, samples: r.pcm.length, sample_rate: r.sample_rate};
      return {ok: true, engine: r.engine, voice: r.voice, duration_s: r.duration_s, receipt: rc};
    });
}
```

And in `enable()` (inside the same tap), when the page language is Spanish:

```js
if (S.lang === "es" && window.AE_VOICE_ES) AE_VOICE_ES.enable().catch(() => {});
```

The Spanish labels in `ae-voice.js` (`sub: "tiny-voca · solo inglés"`, `fb_web`) should then say
`"tiny-voca-latam · español (es-419) · en tu dispositivo"` when the Spanish engine is ready.
Keep the Web Speech fallback for when it is not.

## What changes for the visitor

| | before | after |
| --- | --- | --- |
| `lang=es` | browser voice (Web Speech) or text only | tiny-voca-es on device, LATAM pronunciation |
| download | 0 MB | +22 MB (model 21.4 MB + eSpeak NG 0.95 MB), only after the tap |
| receipt | `engine: "web-speech"` | `engine: "tiny-voca-latam"`, `model: marcosmaceo/tiny-voca-es@9898eae` |

## Voice identities

Same mapping as the English voice; the identity follows the voice slot:

- **F2 = "nous girl"**, root voice, principal `HUMAN://ROOT` (here: tiny-voca-es F2, a Madrid-trained voice)
- **M2 = "hermes-agent"**, build voice, principal `agent` (here: tiny-voca-es M2, a Valladolid-trained voice)

Identity does not transfer authority: HUMAN://ROOT.

## Honest label

Phase 1 is Madrid-trained voices with a LATAM pronunciation map (seseo, yeísmo, a few
Mesoamerican place names). Say so in the UI; don't call it a Mexican or Guatemalan voice
until the phase 2 voices are trained.
