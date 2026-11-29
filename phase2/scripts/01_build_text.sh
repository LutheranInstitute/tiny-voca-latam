#!/usr/bin/env bash
# Laptop/CPU. Scripts for the teacher: Common Voice ES (CC0) + LATAM templates. No GPU.
source "$(dirname "$0")/common.sh"
upstream
# TODO(phase 2): add LATAM templates (pesos, quetzales, MX/GT place and family names, ustedes) before running.
cd "$UPSTREAM"
python scripts/build_text_es.py --collector "$DATA/common-voice/sentence-collector.txt" \
  --wiki "$DATA/common-voice/wiki.es.txt" --output "$DATA/scripts-es419.jsonl" --count "${COUNT:-11000}"
