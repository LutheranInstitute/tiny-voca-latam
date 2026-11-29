#!/usr/bin/env bash
# GPU. Qwen3-TTS Base clones the references and reads every script; Whisper screens (15% WER, one retry).
source "$(dirname "$0")/common.sh"
need_go_ahead "teacher audio (~20 h) + Whisper screening"
upstream
cd "$UPSTREAM" && python scripts/generate_audio.py --help >/dev/null
# TODO(phase 2): fill in the exact flags from upstream generate_audio.py at $UPSTREAM_REV
# (voices.json from 02, scripts from 01, output root, budget deadline).
echo "skeleton: see upstream docs/training-es.md, 'Phase 1 — GPU host'"; exit 2
