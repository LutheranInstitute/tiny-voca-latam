#!/usr/bin/env python3
"""Add the ``es-419`` accent (seseo + yeísmo) to tiny_voca.languages.spanish.

Same rule as web/latam.js (phase 1), so training phonemes (phase 2) and the
browser front end agree: θ → s, ʎ → ʝ. The text lexicon (Oaxaca, Xela…) lives
in web/latam.js and in the phase 2 text templates.

    python accent_es419.py --apply path/to/src/tiny_voca/languages/spanish.py
    python accent_es419.py --check path/to/src/tiny_voca/languages/spanish.py

SPDX-License-Identifier: GPL-3.0-or-later
"""
import argparse
import sys
from pathlib import Path

MARK = "# tiny-voca-latam: es-419"
PATCH = f'''

{MARK}
def _latam(words):
    """Latin American (es-419): seseo and yeísmo. Same rule as tiny-voca-latam web/latam.js."""
    return [[("ʝ" if phone == "ʎ" else _seseo(phone), stress) for phone, stress in word] for word in words]


ACCENTS["es-419"] = Accent("es-419", "Latin American (seseo + yeísmo)", "es", _latam)
'''


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("spanish_py", type=Path)
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--apply", action="store_true")
    g.add_argument("--check", action="store_true")
    a = p.parse_args()
    src = a.spanish_py.read_text(encoding="utf-8")
    if "ACCENTS = {" not in src or "def _seseo" not in src:
        sys.exit("unexpected spanish.py: no ACCENTS table or _seseo; check the upstream revision")
    present = MARK in src
    if a.check:
        print("es-419 present" if present else "es-419 missing")
        sys.exit(0 if present else 1)
    if not present:
        a.spanish_py.write_text(src.rstrip("\n") + "\n" + PATCH, encoding="utf-8")
    print(f"es-419 {'already ' if present else ''}applied to {a.spanish_py}")


if __name__ == "__main__":
    main()
