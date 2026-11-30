#!/usr/bin/env node
// Render a sentence with tiny-voca-es, raw Castilian (es-ES) or LATAM (es-419), to WAV.
//
//   node tools/render.mjs --text "Hola, ¿cómo estás?" --voice F2 --accent es-419 --out hola.wav
//   node tools/render.mjs --samples out/         # the 4 reference samples (F2/M2 × es-ES/es-419)
//   node tools/render.mjs --voice ae-F1 --out ae-F1.wav   # de novo voices: ae-F1, ae-M1 (voices/denovo/)
//
// Phonemes come from the same eSpeak NG 1.52.0 WebAssembly build the web demo
// uses (web/espeak), so Node and the browser read text identically.
// SPDX-License-Identifier: GPL-3.0-or-later
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createEspeak } from "../web/espeak/espeak.js";
import { LATAM, phonemize } from "../web/latam.js";
import { createSession, loadModelFiles, MODEL, WEB, wav, withDenovo } from "./model.mjs";

export const SAMPLE_TEXT = "Hola, ¿cómo estás? Hoy hacemos un mundo.";

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    out[key] = next && !next.startsWith("--") ? (i++, next) : true;
  }
  return out;
}

export async function renderer() {
  const espeak = await createEspeak(path.join(WEB, "espeak"));
  if (espeak.version !== MODEL.espeakVersion) throw new Error(`eSpeak NG ${espeak.version}, model needs ${MODEL.espeakVersion}`);
  const { onnx: pinned, config } = await loadModelFiles();
  const { onnx, voices } = await withDenovo(pinned);
  const session = await createSession(onnx);
  return {
    espeak, config, voices,
    phones: (text, accent) => phonemize(text, espeak.phonemize, { accent }),
    async render(text, voice, accent, speed = 1) {
      const phones = phonemize(text, espeak.phonemize, { accent });
      const v = voices[voice];
      if (!v) throw new Error(`unknown voice ${voice} (${Object.keys(voices).join(", ")})`);
      const audio = await session.run(phones, v.index, speed, v.prosody);
      return { phones, audio, bytes: wav(audio, config.sample_rate) };
    },
  };
}

async function main() {
  const a = args(process.argv.slice(2));
  const r = await renderer();
  if (a.samples) {
    const dir = typeof a.samples === "string" ? a.samples : "samples";
    await mkdir(dir, { recursive: true });
    for (const voice of ["F2", "M2"]) for (const accent of ["es-ES", LATAM]) {
      const { phones, bytes, audio } = await r.render(SAMPLE_TEXT, voice, accent);
      const file = path.join(dir, `${voice}-${accent}.wav`);
      await writeFile(file, bytes);
      console.log(`${file}\t${(audio.length / r.config.sample_rate).toFixed(2)} s\t${phones.symbols.join(" ")}`);
    }
    return;
  }
  const text = a.text || SAMPLE_TEXT;
  const voice = a.voice || "F2";
  const accent = a.accent || LATAM;
  const { phones, bytes, audio } = await r.render(text, voice, accent, Number(a.speed || 1));
  const file = a.out || `${voice}-${accent}.wav`;
  await writeFile(file, bytes);
  console.log(`${file}\t${(audio.length / r.config.sample_rate).toFixed(2)} s\t${phones.symbols.join(" ")}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message || e); process.exit(1); });
