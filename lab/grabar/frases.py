"""Pick the starter prompt set lab/grabar/frases.txt (run once; the output is committed).

    python frases.py --cv sentence-collector.txt --propias frases-propias.txt \
        --upstream path/to/tiny-voca/src --out frases.txt

--cv: Mozilla Common Voice server/data/es/sentence-collector.txt (CC0-1.0).
--upstream: stdevMac/tiny-voca src/ at a4bf2bd with the es-419 patch (phase2/scripts/accent_es419.py), eSpeak NG 1.52.0.
SPDX-License-Identifier: GPL-3.0-or-later
"""
import argparse, random, re, sys, unicodedata, collections, os
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--cv", required=True); ap.add_argument("--propias", required=True)
ap.add_argument("--upstream", required=True); ap.add_argument("--out", required=True)
A = ap.parse_args()
sys.path.insert(0, A.upstream)
os.environ["TINY_VOCA_ACCENT"] = "es-419"
from tiny_voca.text import phonemize

LEX = {"oaxaca":"uajaca","oaxaqueño":"uajaqueño","oaxaqueña":"uajaqueña","texas":"tejas","texano":"tejano","texana":"tejana",
       "xalapa":"jalapa","xela":"shela","mixco":"mishco","xocomil":"shocomil","ximena":"jimena"}
LEX_RE = re.compile(r"(?<![\w])(" + "|".join(LEX) + r")(?![\w])", re.I)
def rewrite(t): return LEX_RE.sub(lambda m: LEX[m.group(0).lower()], t)

OK = re.compile(r"^[¿¡A-ZÁÉÍÓÚÑÜ][A-Za-zÁÉÍÓÚÑÜáéíóúñü ,.;:¿?¡!]*$")
PENINSULAR = re.compile(r"\b(vosotros|vosotras|os|vuestr[oa]s?|sois|habéis|tenéis|vale|ordenador|coger|cogió|cogí|chaval\w*|guay|gilipollas|joder|hostia|coño|móvil|zumo|piso)\b|\w+(áis|éis)\b", re.I)
BAD = re.compile(r"\b(cojon\w*|gilipoll\w*|coña|indi[oa]s?|violaci\w*|terroris\w*|asesin\w*|sangre|estúpid\w*|idiota\w*|imbécil\w*|tetas?|droga\w*|borrach\w*|(?!caos)\w+aos|jod\w*|put[ao]s?|cag\w*|leche|puta|puto|mierda|culo|cabrón|pendejo|maric\w*|negr[oa]s? de mierda|sexo|polla|follar|nazi|matar\w*|muerte|suicid\w*)\b", re.I)
roman = re.compile(r"\b[IVXLC]{2,}\b")

def words(t): return re.findall(r"[A-Za-zÁÉÍÓÚÑÜáéíóúñü]+", t)
def clean(line):
    t = unicodedata.normalize("NFC", line.strip()).replace("  ", " ")
    if not t or not OK.match(t) or roman.search(t) or PENINSULAR.search(t) or BAD.search(t): return None
    w = words(t)
    if not 4 <= len(w) <= 15: return None
    if sum(1 for x in w[1:] if x[0].isupper()) > 2: return None       # few proper nouns
    if any(len(x) > 16 for x in w): return None
    if re.search(r"[¿¡]\s|[¿¡][a-záéíóúñü]|\b[áéóú]\b|w|th|sh|\bpedo\b|\bcaca\b", t, re.I if False else 0): return None
    if re.search(r"w|th|sh", t.lower()): return None
    if t.count("¿") != t.count("?") or t.count("¡") != t.count("!"): return None
    if t[-1] in ":;,": return None
    if t[-1] not in ".?!": t += "."
    return t

def phones(t):
    p = phonemize(rewrite(t))
    if p.unknown: return None
    return [s for s in p.symbols if not s.startswith("<") and s.isalpha() or s in ("tʃ","dʒ","ts","pː","aɪ","aʊ","eɪ","eʊ","oɪ")]

src = open(A.cv, encoding="utf-8").read().splitlines()
seen, cands = set(), []
for line in src:
    t = clean(line)
    if not t: continue
    key = re.sub(r"\W+", " ", t.lower()).strip()
    if key in seen: continue
    seen.add(key)
    try: ph = phones(t)
    except Exception: continue
    if ph: cands.append((t, len(words(t)), ph))
print("candidates", len(cands), file=sys.stderr)

random.seed(20261129)
random.shuffle(cands)
quota = {(4,6):200, (7,9):520, (10,12):480, (13,15):300}
counts = collections.Counter()
chosen = []
for (lo, hi), q in quota.items():
    pool = [c for c in cands if lo <= c[1] <= hi]
    for _ in range(min(q, len(pool))):
        sample = random.sample(pool, min(300, len(pool)))
        best = max(sample, key=lambda c: sum(1.0/(1+counts[p]) for p in set(c[2])) / len(set(c[2])) ** 0.3)
        pool.remove(best); chosen.append(best); counts.update(best[2])
rest = [c for c in cands if 6 <= c[1] <= 13 and c not in chosen]
while len(chosen) < 1500 and rest:
    sample = random.sample(rest, min(300, len(rest)))
    best = max(sample, key=lambda c: sum(1.0/(1+counts[p]) for p in set(c[2])) / len(set(c[2])) ** 0.3)
    rest.remove(best); chosen.append(best); counts.update(best[2])
chosen.sort(key=lambda c: c[1])
own = [l.strip() for l in open(A.propias, encoding="utf-8") if l.strip()]
bad_own = []
for t in own:
    try:
        if phones(t) is None: bad_own.append(t)
    except Exception as e: bad_own.append((t, str(e)))
print("own", len(own), "bad", bad_own, file=sys.stderr)
print("chosen", len(chosen), "phone types", len(counts), sorted(counts.items(), key=lambda x: x[1])[:12], file=sys.stderr)
with open(A.out, "w", encoding="utf-8") as f:
    f.write("# tiny-voca-latam · lab/grabar/frases.txt · una frase por línea; las líneas con # se ignoran.\n")
    f.write("# Parte A (1-%d): Mozilla Common Voice, server/data/es/sentence-collector.txt, CC0-1.0,\n" % len(chosen))
    f.write("#   github.com/common-voice/common-voice @ 5bdee4fa8574b393d1dfea48846e945daf63fe61 (blob 9c73204).\n")
    f.write("#   Filtradas: 4-15 palabras, sin cifras ni comillas, sin vosotros, sin fonemas fuera del inventario es-419;\n")
    f.write("#   equilibradas por longitud y cobertura de fonemas con lab/grabar/frases.py (semilla fija).\n")
    f.write("# Parte B (%d): preguntas y exclamaciones con ¿¡ y vocabulario mesoamericano,\n" % len(own))
    f.write("#   escritas para tiny-voca-latam por L:// Instituto Luterano Latinoamericano, CC0-1.0 (dominio público);\n")
    f.write("#   también en lab/grabar/frases-propias.txt.\n")
    f.write("# --- A · Common Voice (CC0-1.0) ---\n")
    for c in chosen: f.write(c[0] + "\n")
    f.write("# --- B · L:// tiny-voca-latam (CC0-1.0) ---\n")
    for t in own: f.write(t + "\n")
