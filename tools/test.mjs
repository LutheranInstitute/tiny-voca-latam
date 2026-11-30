#!/usr/bin/env node
// tiny-voca-latam tests. `npm test` (in tools/). Needs network once for the model.
//   1. the model's symbol table equals the front end's (61 symbols)
//   2. es-419 phonemes for the reference sentence contain no θ and no ʎ; es-ES does contain θ
//   3. every emitted id is inside the inventory, on a stress corpus
//   4. the lexicon rewrites land on the phones we expect
//   5. renders F2/M2 × es-ES/es-419 and checks the audio is non-silent and finite
//   6. de novo voices æ-F1 / æ-M1: recipe rows land in the patched model; renders are non-silent and finite
//   7. (optional) the WASM eSpeak equals a native espeak-ng 1.52.0 on PATH
// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { LATAM, SYMBOLS } from "../web/latam.js";
import { renderer, SAMPLE_TEXT } from "./render.mjs";
import { wav } from "./model.mjs";

const outDir = process.env.OUT || path.join(process.cwd(), "out");
let failures = 0;
const check = async (name, fn) => {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (e) { failures++; console.log(`FAIL ${name}\n     ${e.message}`); }
};

const r = await renderer();

await check("model symbols == front-end symbols (61)", () => {
  assert.equal(SYMBOLS.length, 61);
  assert.deepEqual(r.config.symbols, SYMBOLS);
});

await check("reference sentence: es-ES has θ, es-419 has none", () => {
  const es = r.phones(SAMPLE_TEXT, "es-ES").symbols;
  const la = r.phones(SAMPLE_TEXT, LATAM).symbols;
  console.log(`     es-ES : ${es.join(" ")}`);
  console.log(`     es-419: ${la.join(" ")}`);
  assert.ok(es.includes("θ"), "es-ES should read 'hacemos' with θ");
  assert.ok(!la.includes("θ"), "es-419 must not contain θ");
});

const CORPUS = [
  "La calle de la plaza: cinco zapatos, diez cervezas y una llave.",
  "Ya llegó Ximena de Oaxaca; vamos a Xalapa, a Texas y a Xela.",
  "En Mixco sopla el Xocomil. ¿Quién llama? ¡Yo, desde Tegucigalpa!",
  "Precio: 1.250,50 quetzales; el 12 de octubre de 2026, a las 19:30.",
  "Sr. Pérez, la Dra. Gómez dice: «hacemos un mundo» — ¿verdad?",
  "Wi-Fi, WhatsApp, Zoom y GitHub: el lenguaje de los agentes.",
];
await check("es-419 corpus: ids in inventory, no θ, no ʎ", () => {
  for (const text of CORPUS) {
    const p = r.phones(text, LATAM);
    for (const id of p.ids) assert.ok(id >= 0 && id < SYMBOLS.length, `id ${id} in "${text}"`);
    assert.ok(!p.symbols.includes("θ"), `θ in "${text}"`);
    assert.ok(!p.symbols.includes("ʎ"), `ʎ in "${text}"`);
    if (p.unknown.length) console.log(`     note: <unk> for ${p.unknown.join(",")} in "${text}"`);
  }
});

await check("lexicon: Oaxaca→wa'xaka, Texas→'texas, Xela→'ʃela, Mixco→'miʃko", () => {
  const s = (t) => r.phones(t, LATAM).symbols.filter((x) => !x.startsWith("<")).join("");
  assert.equal(s("Oaxaca"), "waxaka");
  assert.equal(s("Texas"), "texas");
  assert.equal(s("Xela"), "ʃela");
  assert.equal(s("Mixco"), "miʃko");
  assert.equal(s("calle"), "kaʝe");
  assert.equal(s("cinco"), "sinko");
});

await check("render F2/M2 × es-ES/es-419 (non-silent, finite)", async () => {
  await mkdir(outDir, { recursive: true });
  for (const voice of ["F2", "M2"]) for (const accent of ["es-ES", LATAM]) {
    const { audio, bytes } = await r.render(SAMPLE_TEXT, voice, accent);
    let peak = 0, sum = 0;
    for (const v of audio) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); sum += v * v; }
    const rms = Math.sqrt(sum / audio.length);
    const secs = audio.length / r.config.sample_rate;
    assert.ok(secs > 1 && secs < 10, `duration ${secs}`);
    assert.ok(rms > 0.005, `rms ${rms}`);
    const file = path.join(outDir, `${voice}-${accent}.wav`);
    await writeFile(file, bytes);
    console.log(`     ${file}  ${secs.toFixed(2)} s  peak ${peak.toFixed(3)}  rms ${rms.toFixed(4)}`);
  }
});

await check("de novo voices ae-F1 / ae-M1 (recipes verified, non-silent, finite)", async () => {
  assert.deepEqual(Object.keys(r.voices), ["F2", "M2", "ae-F1", "ae-M1"]);
  for (const voice of ["ae-F1", "ae-M1"]) {
    let audio = [];
    for (const text of [SAMPLE_TEXT, "¿A qué hora sale la camioneta para Xela?"]) audio = audio.concat(Array.from((await r.render(text, voice, LATAM)).audio));
    let sum = 0;
    for (const v of audio) { assert.ok(Number.isFinite(v)); sum += v * v; }
    const rms = Math.sqrt(sum / audio.length), secs = audio.length / r.config.sample_rate;
    assert.ok(secs > 3 && secs < 15, `duration ${secs}`);
    assert.ok(rms > 0.005, `rms ${rms}`);
    const file = path.join(outDir, `${voice}.wav`);
    await writeFile(file, wav(Float32Array.from(audio), r.config.sample_rate));
    console.log(`     ${file}  ${secs.toFixed(2)} s  rms ${rms.toFixed(4)}`);
  }
});

let native = null;
try { native = execFileSync("espeak-ng", ["--version"], { encoding: "utf8" }); } catch { /* not installed */ }
if (native) {
  await check(`WASM eSpeak == native (${native.trim().split("  ")[0]})`, () => {
    if (!native.includes("1.52.0")) throw new Error("native espeak-ng is not 1.52.0; skipped parity claim");
    for (const text of [SAMPLE_TEXT, ...CORPUS]) {
      for (const piece of text.split(/[,.;:?!¿¡«»—]/).map((x) => x.trim()).filter(Boolean)) {
        const n = execFileSync("espeak-ng", ["-q", "--ipa", "--sep=_", "-v", "es", "--stdin"], { input: piece + "\n", encoding: "utf8" });
        assert.equal(r.espeak.phonemize(piece), n, `differs on "${piece}"`);
      }
    }
  });
} else console.log("skip WASM vs native eSpeak (espeak-ng not on PATH)");

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
