#!/usr/bin/env bash
# GPU. Qwen3-TTS VoiceDesign → one reference clip per voice in phase2/voices.json.
source "$(dirname "$0")/common.sh"
need_go_ahead "voice design (Qwen3-TTS VoiceDesign)"
upstream
VOICES="${VOICES:-MX-F,GT-M}"     # phase 2a; LA-F,LA-M are phase 2b
python3 - "$ROOT/phase2/voices.json" "$DATA/voices.json" "$VOICES" <<'PY'
import json, sys
src, dst, keep = sys.argv[1], sys.argv[2], sys.argv[3].split(",")
v = json.load(open(src, encoding="utf-8"))
json.dump({k: {f: v[k][f] for f in ("instruct", "text", "seed")} for k in keep}, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
cd "$UPSTREAM" && python scripts/design_voices.py --root "$DATA/voices" --config "$DATA/voices.json"
echo "Now: a native listener approves each reference in $DATA/voices/references/ before 03."
