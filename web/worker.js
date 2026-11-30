// tiny-voca-latam web worker: eSpeak NG 1.52.0 (WebAssembly) → LATAM front end → tiny-voca-es (ONNX Runtime Web).
//
// Adapted from site/worker.js of github.com/stdevMac/tiny-voca (Apache-2.0,
// commit a4bf2bd979fc40b1bd7e34e13c0164db627d14ec). Changes in this file:
//   - phonemes go through web/latam.js (accent "es-419": seseo + yeísmo + lexicon);
//   - the model is the revision pinned in web/model.js and every file is
//     checked with SHA-256 before use (also when it comes from the cache);
//   - nothing is downloaded until the page sends {type: "load"} (after a tap);
//   - Spanish messages kept, cache renamed "tiny-voca-latam";
//   - de novo voices æ-F1 / æ-M1 (voices/denovo/*.json, see web/denovo.js): their
//     embedding rows are appended to the verified model in memory, and each
//     recipe's prosody (pitch_shift, pitch_range, speed) is applied per voice.
//
// Messages in:  {type:"load"} · {type:"speak", id, text, voice, speed, accent}  (voice = index: 0 F2, 1 M2, 2 æ-F1, 3 æ-M1)
// Messages out: status · ready · sentence · done · error
// SPDX-License-Identifier: GPL-3.0-or-later (this adaptation); original parts Apache-2.0.

import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs";
import { createEspeak } from "./espeak/espeak.js";
import { NothingToPronounce, phonemize, SYMBOLS } from "./latam.js";
import { finished, sentences, shorter } from "./vendor/tiny-voca-es/sentences.js";
import { MODEL } from "./model.js";
import { addVoices, checkRecipe, DENOVO_IDS } from "./denovo.js";

const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const ONLY_SPANISH = "tiny-voca-latam solo lee español por ahora.";
const PEAK = 0.99;
const CACHE = "tiny-voca-latam";

let espeak, session, config;
let voices = [{ id: "F2", label: "F2" }, { id: "M2", label: "M2" }];

const status = (text, progress) => postMessage({ type: "status", text, progress });

async function sha256(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function get(url) {
  let response;
  try { response = await fetch(url); }
  catch (error) { throw new Error(`no se pudo descargar ${url} (${error.message}). ¿Hay conexión?`); }
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

async function fetchBytes(url, label) {
  const response = await get(url);
  const total = Number(response.headers.get("content-length")) || 0;
  if (!response.body || !total) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader();
  const parts = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    status(label, received / total);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  return bytes;
}

// Pinned file: from the cache or the network, always verified. A mismatch is never used and never cached.
async function pinned(file, label) {
  const url = MODEL.base + file.name;
  let store = null;
  try {
    store = await caches.open(CACHE);
    const hit = await store.match(url);
    if (hit) {
      const bytes = new Uint8Array(await hit.arrayBuffer());
      if (await sha256(bytes) === file.sha256) { status(label, 1); return bytes; }
      await store.delete(url);
    }
  } catch { store = null; }
  const bytes = await fetchBytes(url, label);
  status("Verificando SHA-256");
  const digest = await sha256(bytes);
  if (digest !== file.sha256) throw new Error(`${file.name}: SHA-256 no coincide (${digest.slice(0, 12)}…). No se usa.`);
  if (store) store.put(url, new Response(bytes)).catch(() => {});
  return bytes;
}

async function loadFrontEnd() {
  espeak = await createEspeak(new URL("./espeak/", import.meta.url).href);
  if (espeak.version !== MODEL.espeakVersion) throw new Error(`eSpeak NG ${espeak.version}; el modelo necesita ${MODEL.espeakVersion}`);
  phonemize("Hola.", espeak.phonemize);
}

async function loadModel() {
  const json = await pinned(MODEL.files.config, "Descargando la configuración");
  config = JSON.parse(new TextDecoder().decode(json));
  if (JSON.stringify(config.symbols) !== JSON.stringify(SYMBOLS)) throw new Error("los símbolos del modelo no coinciden con el front end");
  const [bytes, recipes] = await Promise.all([pinned(MODEL.files.onnx, "Descargando el modelo (21 MB)"), loadDenovo()]);
  status("Iniciando el modelo");
  ort.env.wasm.wasmPaths = ORT;
  ort.env.wasm.numThreads = 1;
  session = await ort.InferenceSession.create(recipes.length ? addVoices(bytes, recipes) : bytes, { executionProviders: ["wasm"] });
  voices = [...voices.slice(0, 2), ...recipes.map((r) => ({ id: r.id, label: r.label, prosody: r.prosody }))];
}

// De novo voice recipes (small JSON in this repo), checked against the pinned model and their own row SHA-256.
// If one cannot be loaded the demo keeps working with F2 and M2.
async function loadDenovo() {
  const digest = (bytes) => crypto.subtle.digest("SHA-256", bytes);
  try {
    return await Promise.all(DENOVO_IDS.map(async (id) => {
      const recipe = await (await get(new URL(`../voices/denovo/${id}.json`, import.meta.url).href)).json();
      return checkRecipe(recipe, MODEL, digest);
    }));
  } catch (error) {
    console.warn("voces de novo no disponibles:", error);
    return [];
  }
}

async function synthesize(phones, voice, speed) {
  const count = phones.ids.length;
  const prosody = (voices[voice] && voices[voice].prosody) || {};
  const integers = (values) => new ort.Tensor("int64", BigInt64Array.from(values.map(BigInt)), [1, count]);
  const scalar = (value) => new ort.Tensor("float32", Float32Array.from([value]), [1]);
  const output = await session.run({
    tokens: integers(phones.ids), stress: integers(phones.stress),
    voice: new ort.Tensor("int64", BigInt64Array.from([BigInt(voice)]), [1]),
    speed: scalar(speed * (prosody.speed ?? 1)), pitch_shift: scalar(prosody.pitch_shift ?? 0), pitch_range: scalar(prosody.pitch_range ?? 1),
  });
  let frames = 0;
  for (const value of output.durations.data) frames += Number(value);
  return frames > config.max_frames ? null : output.audio.data;
}

function limitPeak(samples) {
  let loudest = 0;
  for (let i = 0; i < samples.length; i++) loudest = Math.max(loudest, Math.abs(samples[i]));
  if (loudest > PEAK) for (let i = 0; i < samples.length; i++) samples[i] *= PEAK / loudest;
}

async function read(piece, voice, speed, accent) {
  let phones;
  try { phones = phonemize(piece, espeak.phonemize, { accent }); }
  catch (error) { if (error instanceof NothingToPronounce) return []; throw error; }
  if (phones.ids.length <= config.max_tokens - 12) {
    const audio = await synthesize(phones, voice, speed);
    if (audio) return [[phones, audio]];
  }
  const pieces = shorter(piece);
  if (!pieces.length) throw new Error(`una palabra es demasiado larga: ${piece.slice(0, 40)}`);
  const result = [];
  for (const part of pieces) result.push(...await read(part, voice, speed, accent));
  return result;
}

async function speak({ id, text, voice, speed, accent }) {
  if (!voices[voice]) throw new Error(`voz ${voice} no disponible`);
  const started = performance.now();
  const list = sentences(finished(text));
  const parts = [], spoken = [];
  for (let index = 0; index < list.length; index++) {
    for (const [phones, audio] of await read(list[index], voice, speed, accent)) {
      parts.push(audio);
      spoken.push(phones.symbols.join(" "));
      const heard = audio.slice();
      limitPeak(heard);
      postMessage({ type: "sentence", id, index, total: list.length, phonemes: phones.symbols.join(" "),
                    audio: heard, sampleRate: config.sample_rate }, [heard.buffer]);
    }
  }
  if (!parts.length) { postMessage({ type: "error", id, message: ONLY_SPANISH, plain: true }); return; }
  const audio = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) { audio.set(p, offset); offset += p.length; }
  limitPeak(audio);
  postMessage({ type: "done", id, audio, sampleRate: config.sample_rate, phonemes: spoken,
                totalTime: performance.now() - started }, [audio.buffer]);
}

onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      await Promise.all([loadFrontEnd(), loadModel()]);
      postMessage({ type: "ready", voices: voices.map((v) => v.id.replace("ae-", "æ-")), denovo: voices.length - 2, sampleRate: config.sample_rate, espeak: espeak.version });
    } else if (data.type === "speak") {
      await speak(data);
    }
  } catch (error) {
    postMessage({ type: "error", id: data.id, message: String(error && error.message || error) });
  }
};
