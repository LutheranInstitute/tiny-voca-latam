#!/usr/bin/env bash
# CPU. Export ONNX + JSON, write SHA256SUMS, then pin the new revision in web/model.js by hand.
source "$(dirname "$0")/common.sh"
upstream
# TODO(phase 2): python -m tiny_voca.export ... ; sha256sum *.onnx *.json > SHA256SUMS
echo "skeleton"; exit 2
