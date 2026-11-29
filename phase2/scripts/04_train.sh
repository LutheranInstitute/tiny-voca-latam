#!/usr/bin/env bash
# GPU. Prepare, annotate (align) and train tiny-voca 4.5M on the screened audio. ~8 h on one RTX 4090 upstream.
source "$(dirname "$0")/common.sh"
need_go_ahead "training (~8 h RTX 4090)"
upstream
# TODO(phase 2): speakers = ("MX-F", "GT-M") in the run config; then upstream run_pipeline.sh stages
# prepare → annotate → train → anneal (scripts/anneal_es.sh).
echo "skeleton: see upstream scripts/run_pipeline.sh"; exit 2
