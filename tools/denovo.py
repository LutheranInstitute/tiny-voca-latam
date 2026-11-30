#!/usr/bin/env python3
"""De novo voices for tiny-voca-es: synthetic voices that belong to no person.

    python tools/denovo.py build                 # recipes -> voices/denovo/ae-*.json (rows + SHA-256)
    python tools/denovo.py check                 # rows regenerate exactly; embedding-distance guardrail
    python tools/denovo.py audio [--write]       # rendered-audio guardrail (resemblyzer, faster-whisper) + pitch
    python tools/denovo.py samples --out DIR     # ae-F1.wav, ae-M1.wav
    python tools/denovo.py onnx --out FILE.onnx  # local 4-voice model (F2, M2, ae-F1, ae-M1); never committed

Method (deterministic, CPU only, no training, no recordings):
  tiny-voca-es selects its speaker with two embedding tables, model.voices.weight
  (phoneme encoder) and model.frame_voices.weight (frame-level prosody + waveform
  stack), each [2, 192]: row 0 = F2, row 1 = M2. Both are synthetic voices designed
  from text descriptions (Qwen3-TTS VoiceDesign), not people. For each table a new
  row is

      row = w_F2 * F2 + w_M2 * M2 + k * mean(|F2|, |M2|) * u

  where u is a unit vector orthogonal to span(F2, M2), drawn with
  numpy.random.default_rng(seed + j) (j = 0 voices table, 1 frame table), and k is
  the recipe's offset for that table. The rows are written into the recipe with
  their SHA-256 so the browser (web/denovo.js) appends them to the pinned model
  without needing numpy. Prosody (pitch_shift, pitch_range, speed) rides along.

Needs: numpy, onnx (build/check/onnx); onnxruntime (samples/audio);
       resemblyzer + librosa + faster-whisper (audio, optional); node (phonemes).
SPDX-License-Identifier: GPL-3.0-or-later
"""
import argparse, hashlib, json, re, struct, subprocess, sys, urllib.request
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "voices" / "denovo"
TABLES = ("model.voices.weight", "model.frame_voices.weight")
BUILT_IN = {"F2": 0, "M2": 1}
FRAME_COSINE_MAX = 0.6  # F2 vs M2 themselves: 0.146 in the frame table, 0.251 in the encoder table
# Samples: the repo's reference sentence + the Xela question, cut into sentences the way the web demo does
# (web/vendor/tiny-voca-es/sentences.js), so a sample matches what the browser plays.
SAMPLE_TEXT = ["Hola, ¿cómo estás?", "Hoy hacemos un mundo.", "¿A qué hora sale la camioneta para Xela?"]
CHECK_TEXT = ["Hola, ¿cómo estás? Hoy hacemos un mundo.", "¿A qué hora sale la camioneta para Xela?",
    "La lluvia cae sobre Quetzaltenango y Mazatenango; ya llegó Xóchitl.",
    "Buenos días, la clase empieza a las siete de la noche.",
    "Mi abuela vive en Chichicastenango y vende huipiles en el mercado.",
    "¿Ya comiste? Hay tamales y chocolate caliente en la cocina.",
]

# The recipes. Seeds and offsets were chosen on CPU by a small search: renders had to
# stay intelligible (Whisper CER near the built-ins) and land far from F2 and M2 on a
# speaker-verification model (see "guardrail" in each JSON). Change a line here, run
# `build`, `check` and `audio --write`, and the JSON follows.
RECIPES = [
    {
        "id": "ae-F1", "name": "æ-F1", "label": "æ-F1 · voz de novo (mujer)", "label_en": "æ-F1 · de novo voice (woman)",
        "gender": "female",
        "sources": {"F2": 0.75, "M2": 0.25},
        "offset": {"seed": 312, "voices": 0.0, "frame_voices": 2.0},
        "prosody": {"pitch_shift": 0.0, "pitch_range": 1.0, "speed": 1.0},
    },
    {
        "id": "ae-M1", "name": "æ-M1", "label": "æ-M1 · voz de novo (hombre)", "label_en": "æ-M1 · de novo voice (man)",
        "gender": "male",
        "sources": {"F2": 0.25, "M2": 0.75},
        "offset": {"seed": 412, "voices": 0.0, "frame_voices": 1.9},
        "prosody": {"pitch_shift": 0.0, "pitch_range": 1.0, "speed": 0.95},
    },
]


def pinned_model():
    src = (ROOT / "web" / "model.js").read_text(encoding="utf-8")
    rev = re.search(r'revision: "([0-9a-f]{40})"', src).group(1)
    base = re.search(r'base: "([^"]+)"', src).group(1)
    onnx_sha = re.search(r'onnx: Object\.freeze\(\{ name: "tiny-voca-es\.onnx", bytes: \d+, sha256: "([0-9a-f]{64})"', src).group(1)
    return {"repo": re.search(r'repo: "([^"]+)"', src).group(1), "revision": rev, "base": base, "onnx_sha256": onnx_sha}


def model_bytes():
    m = pinned_model()
    cache = ROOT / ".cache" / f"{m['revision'][:12]}-tiny-voca-es.onnx"
    data = cache.read_bytes() if cache.exists() else urllib.request.urlopen(m["base"] + "tiny-voca-es.onnx", timeout=120).read()
    digest = hashlib.sha256(data).hexdigest()
    if digest != m["onnx_sha256"]:
        sys.exit(f"tiny-voca-es.onnx sha256 {digest} != pinned {m['onnx_sha256']}")
    if not cache.exists():
        cache.parent.mkdir(exist_ok=True); cache.write_bytes(data)
    return data


def tables(data):
    import onnx
    from onnx import numpy_helper
    model = onnx.load_from_string(data)
    t = {i.name: numpy_helper.to_array(i).astype(np.float32) for i in model.graph.initializer if i.name in TABLES}
    assert set(t) == set(TABLES) and all(a.shape == (2, 192) for a in t.values()), "unexpected voice tables"
    return model, t


def orthogonal(table, seed):
    u = np.random.default_rng(seed).standard_normal(table.shape[1])
    q, _ = np.linalg.qr(table.T.astype(np.float64))
    u = u - q @ (q.T @ u)
    return u / np.linalg.norm(u)


def make_rows(recipe, t):
    rows = {}
    for j, name in enumerate(TABLES):
        a = t[name].astype(np.float64)
        e = sum(w * a[BUILT_IN[s]] for s, w in recipe["sources"].items())
        k = recipe["offset"]["voices" if j == 0 else "frame_voices"]
        if k:
            e = e + k * np.linalg.norm(a, axis=1).mean() * orthogonal(a, recipe["offset"]["seed"] + j)
        rows[name] = e.astype(np.float32)
    return rows


def rows_sha(rows):
    return hashlib.sha256(b"".join(struct.pack("<192f", *rows[n]) for n in TABLES)).hexdigest()


def cosine(a, b):
    return float(np.dot(a, b) / np.linalg.norm(a) / np.linalg.norm(b))


def embedding_guardrail(rows, t):
    out = {}
    for n in TABLES:
        short = n.split(".")[1]
        for s, i in BUILT_IN.items():
            out[f"{short}_cosine_{s}"] = round(cosine(rows[n], t[n][i]), 4)
    return out


def expanded(data, all_rows):
    import onnx
    from onnx import numpy_helper
    model, t = tables(data)
    for init in model.graph.initializer:
        if init.name in TABLES:
            init.CopyFrom(numpy_helper.from_array(np.vstack([t[init.name]] + [r[init.name][None] for r in all_rows]), init.name))
    return model.SerializeToString()


def recipe_path(rid):
    return OUT_DIR / f"{rid}.json"


def load_json(rid):
    p = recipe_path(rid)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def write_json(doc):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    text = json.dumps(doc, ensure_ascii=False, indent=1)
    # keep each 192-value row on one line
    text = re.sub(r"\[\n\s+(-?[\d.e+-]+(?:,\n\s+-?[\d.e+-]+)*)\n\s+\]", lambda m: "[" + re.sub(r",\n\s+", ", ", m.group(1)) + "]", text)
    recipe_path(doc["id"]).write_text(text + "\n", encoding="utf-8")


def cmd_build(_):
    data = model_bytes(); _, t = tables(data); m = pinned_model()
    for i, r in enumerate(RECIPES):
        rows = make_rows(r, t)
        old = load_json(r["id"])
        doc = {
            "id": r["id"], "name": r["name"], "label": r["label"], "label_en": r["label_en"], "gender": r["gender"],
            "voice_index": len(BUILT_IN) + i,
            "what": "Synthetic de novo voice. Built only from tiny-voca-es's two built-in synthetic voices (F2, M2: designed from text "
                    "with Qwen3-TTS VoiceDesign, not recordings of people). Belongs to no person; nobody's voice is cloned or imitated.",
            "license": "Rows derived from tiny-voca-es weights (Apache-2.0); recipe and code GPL-3.0-or-later (tiny-voca-latam).",
            "base_model": {"repo": m["repo"], "revision": m["revision"], "onnx_sha256": m["onnx_sha256"]},
            "method": "embedding blend of the built-in speaker rows + offset orthogonal to span(F2, M2); see tools/denovo.py",
            "sources": r["sources"], "offset": r["offset"],
            "offset_scale": "offset k is in units of mean(|F2 row|, |M2 row|) of that table; u = unit vector orthogonal to span(F2, M2) "
                            "from numpy.random.default_rng(seed + j), j = 0 for model.voices.weight, 1 for model.frame_voices.weight",
            "prosody": r["prosody"], "accent": "es-419",
            "guardrail": old.get("guardrail", {}) | {"embedding": embedding_guardrail(rows, t)},
            "rows_sha256": rows_sha(rows),
            "rows": {n: [float(v) for v in rows[n]] for n in TABLES},
        }
        write_json(doc)
        print(f"{recipe_path(r['id']).relative_to(ROOT)}  rows {doc['rows_sha256'][:12]}  {doc['guardrail']['embedding']}")


def cmd_check(_):
    data = model_bytes(); _, t = tables(data); ok = True
    for r in RECIPES:
        doc = load_json(r["id"]); rows = make_rows(r, t)
        stored = {n: np.array(doc["rows"][n], np.float32) for n in TABLES}
        same = all(np.array_equal(stored[n], rows[n]) for n in TABLES) and doc["rows_sha256"] == rows_sha(rows)
        g = embedding_guardrail(rows, t)
        # The frame table carries timbre (pitch, voicing, energy, waveform parameters): it must sit far from F2 and M2.
        # The encoder table is a plain blend by design (it keeps the phoneme reading intelligible), so it is reported, not gated.
        frame = max(v for k, v in g.items() if k.startswith("frame_voices"))
        enc = max(v for k, v in g.items() if k.startswith("voices"))
        far = frame < FRAME_COSINE_MAX
        print(f"{r['id']}: rows regenerate {'yes' if same else 'NO'}; frame-table max cosine to F2/M2 {frame:.3f} "
              f"({'ok' if far else 'TOO CLOSE'}, limit {FRAME_COSINE_MAX}); encoder-table blend cosine {enc:.3f} (by design)")
        ok &= same and far
    sys.exit(0 if ok else 1)


def phonemes(texts):
    js = (f'import {{ createEspeak }} from "{ROOT}/web/espeak/espeak.js"; import {{ phonemize }} from "{ROOT}/web/latam.js";'
          f'const e = await createEspeak("{ROOT}/web/espeak"); const t = JSON.parse(process.argv[1]);'
          'console.log(JSON.stringify(t.map((x) => { const p = phonemize(x, e.phonemize, { accent: "es-419" }); return { ids: p.ids, stress: p.stress }; })));')
    out = subprocess.run(["node", "--input-type=module", "-e", js, json.dumps(texts)], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def session(data, all_rows):
    import onnxruntime as ort
    return ort.InferenceSession(expanded(data, all_rows), providers=["CPUExecutionProvider"])


def run(s, p, voice, prosody=None):
    pr = prosody or {"pitch_shift": 0.0, "pitch_range": 1.0, "speed": 1.0}
    f = lambda v: np.array([v], np.float32)
    return s.run(["audio"], {"tokens": np.array([p["ids"]], np.int64), "stress": np.array([p["stress"]], np.int64),
                             "voice": np.array([voice], np.int64), "speed": f(pr["speed"]),
                             "pitch_shift": f(pr["pitch_shift"]), "pitch_range": f(pr["pitch_range"])})[0].reshape(-1)


def wav(path, samples, rate=24000):
    peak = float(np.max(np.abs(samples))) if len(samples) else 0
    if peak > 0.99: samples = samples * (0.99 / peak)
    pcm = (np.clip(samples, -1, 1) * 32767).round().astype("<i2").tobytes()
    path.write_bytes(b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16)
                     + b"data" + struct.pack("<I", len(pcm)) + pcm)


def cmd_samples(a):
    data = model_bytes(); _, t = tables(data)
    rows = [make_rows(r, t) for r in RECIPES]
    s = session(data, rows); ph = phonemes(SAMPLE_TEXT)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    for i, r in enumerate(RECIPES):
        audio = np.concatenate([run(s, p, 2 + i, r["prosody"]) for p in ph])
        wav(out / f"{r['id']}.wav", audio)
        print(f"{out / (r['id'] + '.wav')}\t{len(audio) / 24000:.2f} s\trms {np.sqrt(np.mean(audio ** 2)):.4f}")


def cmd_onnx(a):
    data = model_bytes(); _, t = tables(data)
    Path(a.out).write_bytes(expanded(data, [make_rows(r, t) for r in RECIPES]))
    print(f"{a.out}: voices 0=F2 1=M2 " + " ".join(f"{2 + i}={r['id']}" for i, r in enumerate(RECIPES)))


def cmd_audio(a):
    import warnings; warnings.filterwarnings("ignore")
    import librosa, difflib, unicodedata
    from resemblyzer import VoiceEncoder, preprocess_wav
    data = model_bytes(); _, t = tables(data)
    rows = [make_rows(r, t) for r in RECIPES]
    s = session(data, rows); ph = phonemes(CHECK_TEXT)
    enc = VoiceEncoder("cpu", verbose=False)
    asr = None
    try:
        from faster_whisper import WhisperModel
        asr = WhisperModel("base", device="cpu", compute_type="int8")
    except Exception as e:  # optional
        print(f"(no faster-whisper: {e}; CER skipped)")
    to16 = lambda x: librosa.resample(x, orig_sr=24000, target_sr=16000)
    emb = lambda au: enc.embed_speaker([preprocess_wav(to16(x), source_sr=16000) for x in au])

    def f0(au):
        v = []
        for x in au:
            f, voiced, _ = librosa.pyin(to16(x), fmin=60, fmax=450, sr=16000, frame_length=1024)
            v.extend(f[voiced])
        return round(float(np.median(v)), 1)

    def norm(text):
        text = "".join(c for c in unicodedata.normalize("NFD", text.lower()) if unicodedata.category(c) != "Mn")
        return " ".join(re.sub(r"[^a-zñ ]", " ", text).split())

    def cer(au):
        if not asr: return None
        err = tot = 0
        for x, text in zip(au, CHECK_TEXT):
            hyp = norm(" ".join(seg.text for seg in asr.transcribe(to16(x), language="es", beam_size=1)[0])); ref = norm(text)
            m = difflib.SequenceMatcher(None, ref, hyp)
            err += max(len(ref), len(hyp)) - sum(b.size for b in m.get_matching_blocks()); tot += len(ref)
        return round(err / tot, 3)

    built = {n: [run(s, p, i) for p in ph] for n, i in BUILT_IN.items()}
    E = {n: emb(au) for n, au in built.items()}
    base = {n: {"median_f0_hz": f0(au), "whisper_base_cer": cer(au)} for n, au in built.items()}
    print("built-in:", base, f"F2~M2 {float(E['F2'] @ E['M2']):.3f}")
    results = {}
    for i, r in enumerate(RECIPES):
        au = [run(s, p, 2 + i, r["prosody"]) for p in ph]
        e = emb(au); fz = f0(au)
        # trivial-variant check: the nearest built-in voice, pitch-shifted to the same median F0
        near = "F2" if float(e @ E["F2"]) >= float(e @ E["M2"]) else "M2"
        shift = float(np.log(fz / base[near]["median_f0_hz"]))
        variant = emb([run(s, p, BUILT_IN[near], {"pitch_shift": shift, "pitch_range": 1.0, "speed": r["prosody"]["speed"]}) for p in ph])
        res = {
            "tool": "resemblyzer 0.1.x VoiceEncoder (GE2E, CPU), cosine of utterance-averaged embeddings over 6 sentences",
            "similarity_F2": round(float(e @ E["F2"]), 3), "similarity_M2": round(float(e @ E["M2"]), 3),
            f"similarity_{near}_pitch_matched": round(float(e @ variant), 3),
            "reference_F2_vs_M2": round(float(E["F2"] @ E["M2"]), 3),
            "threshold": "near-duplicate if similarity >= 0.85 (judgment call; same-voice renders score about 0.99 here)",
            "median_f0_hz": fz, "whisper_base_cer": cer(au),
            "built_in_reference": base,
            "listened_by_a_person": False,
        }
        res["near_duplicate"] = max(res["similarity_F2"], res["similarity_M2"], res[f"similarity_{near}_pitch_matched"]) >= 0.85
        results[r["id"]] = res
        print(r["id"], json.dumps(res, ensure_ascii=False))
    if a.write:
        for r in RECIPES:
            doc = load_json(r["id"]); doc["guardrail"]["audio"] = results[r["id"]]; write_json(doc)
    if any(v["near_duplicate"] for v in results.values()): sys.exit(1)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("build"); sub.add_parser("check")
    p = sub.add_parser("audio"); p.add_argument("--write", action="store_true")
    p = sub.add_parser("samples"); p.add_argument("--out", default="out")
    p = sub.add_parser("onnx"); p.add_argument("--out", required=True)
    a = ap.parse_args()
    {"build": cmd_build, "check": cmd_check, "audio": cmd_audio, "samples": cmd_samples, "onnx": cmd_onnx}[a.cmd](a)


if __name__ == "__main__":
    main()
