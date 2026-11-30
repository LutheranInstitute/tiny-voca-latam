// Shared Node helpers: pinned model download with SHA-256 check, synthesis, WAV writing.
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, "..");
export const WEB = path.join(ROOT, "web");

// Pinned in web/model.js too; keep the two the same (tests compare them).
export { MODEL } from "../web/model.js";
import { MODEL } from "../web/model.js";
import { addVoices, checkRecipe, DENOVO_IDS } from "../web/denovo.js";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Download (once) and verify the pinned model files; returns {onnx: Uint8Array, config: object}. */
export async function loadModelFiles(cacheDir = process.env.TINY_VOCA_CACHE || path.join(ROOT, ".cache")) {
  await mkdir(cacheDir, { recursive: true });
  const out = {};
  for (const [key, file] of Object.entries(MODEL.files)) {
    const local = path.join(cacheDir, `${MODEL.revision.slice(0, 12)}-${file.name}`);
    let bytes;
    if (existsSync(local)) bytes = new Uint8Array(await readFile(local));
    else {
      const url = MODEL.base + file.name;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      bytes = new Uint8Array(await response.arrayBuffer());
    }
    const digest = sha256(bytes);
    if (digest !== file.sha256) throw new Error(`${file.name}: sha256 ${digest} != pinned ${file.sha256}`);
    if (!existsSync(local)) await writeFile(local, bytes);
    out[key] = bytes;
  }
  return { onnx: out.onnx, config: JSON.parse(new TextDecoder().decode(out.config)) };
}

/** The de novo voice recipes (voices/denovo/*.json), checked against the pinned model and their row SHA-256. */
export async function loadDenovo() {
  const digest = async (bytes) => createHash("sha256").update(bytes).digest();
  const list = [];
  for (const id of DENOVO_IDS) {
    const recipe = JSON.parse(await readFile(path.join(ROOT, "voices", "denovo", `${id}.json`), "utf8"));
    list.push(await checkRecipe(recipe, MODEL, digest));
  }
  return list;
}

/** Model bytes with the de novo voices appended (ids 2, 3, …), plus the voice table name → {index, prosody}. */
export async function withDenovo(onnx) {
  const recipes = await loadDenovo();
  const voices = { F2: { index: 0 }, M2: { index: 1 } };
  recipes.forEach((r, i) => { voices[r.id] = { index: 2 + i, prosody: r.prosody, label: r.label }; });
  return { onnx: addVoices(onnx, recipes), voices, recipes };
}

export async function createSession(onnx) {
  const ort = await import("onnxruntime-node");
  const session = await ort.InferenceSession.create(onnx);
  const run = async (phones, voice, speed = 1, prosody = {}) => {
    const n = phones.ids.length;
    const int = (values) => new ort.Tensor("int64", BigInt64Array.from(values.map(BigInt)), [1, n]);
    const f = (v) => new ort.Tensor("float32", Float32Array.from([v]), [1]);
    const output = await session.run({
      tokens: int(phones.ids), stress: int(phones.stress),
      voice: new ort.Tensor("int64", BigInt64Array.from([BigInt(voice)]), [1]),
      speed: f(speed * (prosody.speed ?? 1)), pitch_shift: f(prosody.pitch_shift ?? 0), pitch_range: f(prosody.pitch_range ?? 1),
    });
    return output.audio.data;
  };
  return { run };
}

/** Float32 mono → 16-bit PCM WAV bytes. */
export function wav(samples, rate) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const scale = peak > 0.99 ? 0.99 / peak : 1;
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i] * scale)) * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
