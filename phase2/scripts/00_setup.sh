#!/usr/bin/env bash
# Laptop/CPU. Fetch upstream at the pinned commit, apply the es-419 accent, fetch Common Voice (CC0) text.
source "$(dirname "$0")/common.sh"
upstream
python3 "$HERE/accent_es419.py" --apply "$UPSTREAM/src/tiny_voca/languages/spanish.py"
mkdir -p "$DATA/common-voice"
for f in sentence-collector.txt wiki.es.txt; do
  [[ -f "$DATA/common-voice/$f" ]] || curl -fsSL -o "$DATA/common-voice/$f" \
    "https://raw.githubusercontent.com/common-voice/common-voice/main/server/data/es/$f"
done
echo "ok · upstream $UPSTREAM_REV · accent $TINY_VOCA_ACCENT · Common Voice text in $DATA/common-voice"
