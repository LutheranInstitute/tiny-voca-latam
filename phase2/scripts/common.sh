# Shared guard for phase 2. Source it from every step.
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
UPSTREAM="${UPSTREAM:-$ROOT/.upstream/tiny-voca}"          # stdevMac/tiny-voca checkout
UPSTREAM_REV="a4bf2bd979fc40b1bd7e34e13c0164db627d14ec"     # the commit phase 1 vendored from
DATA="${DATA:-$ROOT/data/phase2}"
export TINY_VOCA_LANGUAGE=es
export TINY_VOCA_ACCENT="${TINY_VOCA_ACCENT:-es-419}"        # needs the es-419 accent patch (accent_es419.py)

# Anything that needs a GPU spends money on a rented card. Refuse unless the go-ahead is explicit.
need_go_ahead() {
  if [[ "${TVL_GO_AHEAD:-}" != "yes" ]]; then
    echo "phase 2 · $1 needs a GPU (rented, paid). Not started." >&2
    echo "Set TVL_GO_AHEAD=yes only after Yael approves the spend." >&2
    exit 3
  fi
}
upstream() {
  if [[ ! -d "$UPSTREAM" ]]; then
    git clone https://github.com/stdevMac/tiny-voca.git "$UPSTREAM"
    git -C "$UPSTREAM" checkout "$UPSTREAM_REV"
  fi
}
