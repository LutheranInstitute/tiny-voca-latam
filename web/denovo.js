// De novo voices for tiny-voca-es: synthetic voices that belong to no person.
//
// tiny-voca-es picks its speaker with two embedding tables, `model.voices.weight`
// (read by the phoneme encoder) and `model.frame_voices.weight` (read by the
// frame-level prosody/waveform stack), each [2, 192]: row 0 = F2, row 1 = M2.
// Both built-in voices were designed from text descriptions with Qwen3-TTS
// VoiceDesign; they are not recordings of anyone (see the model card).
//
// A de novo voice is one more row in each table: a weighted blend of the F2 and
// M2 rows plus an offset along a direction orthogonal to both, built
// deterministically by tools/denovo.py and published as a recipe in
// voices/denovo/*.json (parameters + the resulting rows + their SHA-256).
// At run time this module appends those rows to the pinned, SHA-256-verified
// model bytes in memory. Nothing new is downloaded except the small recipes,
// and no model file is redistributed.
//
// Runs in the browser worker and in Node (tools/model.mjs) unchanged.
// SPDX-License-Identifier: GPL-3.0-or-later

export const DENOVO_TABLES = Object.freeze(["model.voices.weight", "model.frame_voices.weight"]);
export const DENOVO_IDS = Object.freeze(["ae-F1", "ae-M1"]);
const DIM = 192;
const BUILT_IN = 2;

// ---- minimal protobuf reader/writer (only what an ONNX ModelProto needs) ----
function varint(buf, pos) {
  let value = 0, scale = 1, byte;
  do {
    if (pos >= buf.length) throw new Error("protobuf: truncated varint");
    byte = buf[pos++];
    value += (byte & 0x7f) * scale;
    scale *= 128;
  } while (byte & 0x80);
  return [value, pos];
}
function encodeVarint(value) {
  const out = [];
  do { let b = value % 128; value = Math.floor(value / 128); if (value) b |= 0x80; out.push(b); } while (value);
  return Uint8Array.from(out);
}
function fields(buf, start = 0, end = buf.length) {
  const list = [];
  let pos = start;
  while (pos < end) {
    const begin = pos;
    let tag; [tag, pos] = varint(buf, pos);
    const field = Math.floor(tag / 8), wire = tag % 8;
    let dataStart = pos, dataEnd;
    if (wire === 0) { [, pos] = varint(buf, pos); dataEnd = pos; }
    else if (wire === 1) { pos += 8; dataEnd = pos; }
    else if (wire === 5) { pos += 4; dataEnd = pos; }
    else if (wire === 2) { let len; [len, dataStart] = varint(buf, pos); dataEnd = dataStart + len; pos = dataEnd; }
    else throw new Error(`protobuf: wire type ${wire} not supported`);
    if (pos > end) throw new Error("protobuf: field runs past its message");
    list.push({ field, wire, begin, dataStart, end: pos, dataEnd });
  }
  return list;
}
const concat = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const lengthField = (field, payload) => concat([encodeVarint(field * 8 + 2), encodeVarint(payload.length), payload]);
const varintField = (field, value) => concat([encodeVarint(field * 8), encodeVarint(value)]);

function tensorName(buf, f) {
  for (const x of fields(buf, f.dataStart, f.dataEnd)) if (x.field === 8 && x.wire === 2) return new TextDecoder().decode(buf.subarray(x.dataStart, x.dataEnd));
  return null;
}

// TensorProto: dims=1, data_type=2, name=8, raw_data=9.
function extendTensor(buf, f, rows) {
  const parts = [], dims = [];
  let raw = null, type = null;
  for (const x of fields(buf, f.dataStart, f.dataEnd)) {
    if (x.field === 1) {
      if (x.wire === 0) dims.push(varint(buf, x.dataStart)[0]);
      else { let p = x.dataStart; while (p < x.dataEnd) { let v; [v, p] = varint(buf, p); dims.push(v); } }
    } else if (x.field === 9) raw = buf.subarray(x.dataStart, x.dataEnd);
    else { if (x.field === 2) type = varint(buf, x.dataStart)[0]; parts.push(buf.subarray(x.begin, x.end)); }
  }
  if (type !== 1 || dims.length !== 2 || dims[0] !== BUILT_IN || dims[1] !== DIM || !raw || raw.length !== BUILT_IN * DIM * 4)
    throw new Error(`voice table has an unexpected layout (dims ${dims}, type ${type}); this model revision is not supported`);
  const extra = new Uint8Array(rows.length * DIM * 4);
  const view = new DataView(extra.buffer);
  rows.forEach((row, r) => {
    if (row.length !== DIM) throw new Error(`a de novo row has ${row.length} values, needs ${DIM}`);
    row.forEach((v, i) => view.setFloat32((r * DIM + i) * 4, v, true));
  });
  const payload = concat([varintField(1, BUILT_IN + rows.length), varintField(1, DIM), ...parts, lengthField(9, concat([raw, extra]))]);
  return lengthField(5, payload);
}

/**
 * Append de novo voices to the tiny-voca-es model bytes.
 * recipes: parsed voices/denovo/*.json, in order; voice id = 2 + index.
 * Returns new model bytes; the input is not modified.
 */
export function addVoices(model, recipes) {
  const top = fields(model);
  const graph = top.find((x) => x.field === 7 && x.wire === 2);
  if (!graph) throw new Error("ONNX: no graph");
  const pieces = [];
  let done = 0;
  for (const x of fields(model, graph.dataStart, graph.dataEnd)) {
    const name = x.field === 5 && x.wire === 2 ? tensorName(model, x) : null;
    if (name && DENOVO_TABLES.includes(name)) {
      pieces.push(extendTensor(model, x, recipes.map((r) => r.rows[name])));
      done++;
    } else pieces.push(model.subarray(x.begin, x.end));
  }
  if (done !== DENOVO_TABLES.length) throw new Error(`ONNX: found ${done} of ${DENOVO_TABLES.length} voice tables`);
  const newGraph = lengthField(7, concat(pieces));
  return concat([...top.map((x) => (x === graph ? newGraph : model.subarray(x.begin, x.end)))]);
}

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** SHA-256 over the rows as little-endian float32, voices table then frame table (same as tools/denovo.py). */
export async function rowsDigest(recipe, digest) {
  const bytes = new Uint8Array(DENOVO_TABLES.length * DIM * 4);
  const view = new DataView(bytes.buffer);
  DENOVO_TABLES.forEach((t, k) => recipe.rows[t].forEach((v, i) => view.setFloat32((k * DIM + i) * 4, v, true)));
  return hex(await digest(bytes));
}

/** Check a recipe against the pinned model and its own row digest. `digest(bytes)` → ArrayBuffer of SHA-256. */
export async function checkRecipe(recipe, model, digest) {
  if (recipe.base_model?.revision !== model.revision || recipe.base_model?.onnx_sha256 !== model.files.onnx.sha256)
    throw new Error(`${recipe.id}: made for another model revision`);
  const got = await rowsDigest(recipe, digest);
  if (got !== recipe.rows_sha256) throw new Error(`${recipe.id}: rows SHA-256 ${got.slice(0, 12)}… does not match the recipe`);
  return recipe;
}
