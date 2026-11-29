// tiny-voca-latam · LATAM front end for the tiny-voca-es model.
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The released tiny-voca-es model (marcosmaceo/tiny-voca-es) was trained on
// Castilian (es-ES) phonemes from eSpeak NG 1.52.0. This module keeps that
// front end exactly as it is (vendor/tiny-voca-es/frontend.js, Apache-2.0) and
// adds one accent, "es-419" (Latin American Spanish), as a phoneme post-map:
//
//   seseo    θ → s   ("cinco", "zapato", "hacemos" are read with s)
//   yeísmo   ʎ → ʝ   ("calle", "llave" are read like "caye", "yave")
//
// plus a short lexicon of Mesoamerican place names whose written x is not
// read as eSpeak reads it (Oaxaca, Texas, Xalapa, Xela, Mixco…). The lexicon
// rewrites the text eSpeak sees, so the result is still eSpeak phonemes.
//
// Every phone this module emits is already in the model's 61-symbol
// inventory ("symbols" in tiny-voca-es.json): s, ʝ, x, ʃ, w all are. The model
// never receives an id it does not know; the tests check it.

import { ACCENTS, phonemize as phonemizeBase, SYMBOLS } from "./vendor/tiny-voca-es/frontend.js";

export const LATAM = "es-419";

/** Phone rewrites for es-419. Keys and values are eSpeak/tiny-voca phones. */
export const PHONE_MAP = Object.freeze({ "θ": "s", "ʎ": "ʝ" });

/**
 * Words eSpeak's Spanish dictionary reads the Castilian or spelling way, with
 * the spelling that makes eSpeak NG 1.52.0 produce the Latin American reading.
 * Each entry was checked against `espeak-ng -v es --ipa` (see tests).
 * Matching is whole-word and case-insensitive; the first letter's case is kept.
 */
export const LEXICON = Object.freeze({
  "oaxaca": "uajaca",       // wa'xaka, not oak'saka
  "oaxaqueño": "uajaqueño",
  "oaxaqueña": "uajaqueña",
  "texas": "tejas",         // 'texas, as said in Mexico and the Rio Grande Valley
  "texano": "tejano",
  "texana": "tejana",
  "xalapa": "jalapa",
  "xela": "shela",          // Quetzaltenango, Guatemala: 'ʃela
  "mixco": "mishco",        // Guatemala: 'miʃko
  "xocomil": "shocomil",    // Lake Atitlán wind: ʃoko'mil
  "ximena": "jimena",
});

const LEXICON_RE = new RegExp(`(?<![\\p{L}\\p{N}])(${Object.keys(LEXICON).join("|")})(?![\\p{L}\\p{N}])`, "giu");

/** Rewrite lexicon words in a piece of text before eSpeak reads it. */
export function rewriteText(text) {
  return text.replace(LEXICON_RE, (word) => {
    const target = LEXICON[word.toLowerCase()];
    return word[0] === word[0].toUpperCase() ? target[0].toUpperCase() + target.slice(1) : target;
  });
}

/** words: parseEspeak output (arrays of [phone, stress]) → the es-419 phones. */
export function latamWords(words) {
  return words.map((word) => word.map(([phone, stress]) => [PHONE_MAP[phone] ?? phone, stress]));
}

// Register the accent with the vendored front end (its ACCENTS table is the
// documented extension point: accent → transform of the parsed words).
ACCENTS[LATAM] = latamWords;

const SYMBOL_SET = new Set(SYMBOLS);
for (const phone of Object.values(PHONE_MAP)) {
  if (!SYMBOL_SET.has(phone)) throw new Error(`tiny-voca-latam: ${phone} is not in the model's inventory`);
}

/**
 * text → {symbols, ids, stress, unknown}, like the vendored phonemize.
 * espeak(piece) returns the raw stdout of `espeak-ng -q --ipa --sep=_ -v es --stdin`.
 * options.accent: "es-419" (default here), "es-ES" (the model's own, Castilian),
 * or any accent the vendored front end knows ("es-AR", "es-CU").
 */
export function phonemize(text, espeak, options = {}) {
  const accent = options.accent ?? LATAM;
  const reader = accent === LATAM ? (piece) => espeak(rewriteText(piece)) : espeak;
  const result = phonemizeBase(text, reader, { accent });
  // Inventory guard: never hand the model an id outside its table, and never a θ in es-419.
  for (const id of result.ids) {
    if (!Number.isInteger(id) || id < 0 || id >= SYMBOLS.length) throw new Error(`tiny-voca-latam: id ${id} outside the inventory`);
  }
  if (accent === LATAM && result.symbols.includes("θ")) throw new Error("tiny-voca-latam: θ left in es-419 output");
  return result;
}

export { SYMBOLS, NothingToPronounce } from "./vendor/tiny-voca-es/frontend.js";
