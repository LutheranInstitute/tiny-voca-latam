/*! ae-voice-es.js · Spanish (es-419) engine for the æ LAB voice · tiny-voca-latam
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Lets ae-voice.js speak `lang: "es"` with tiny-voca-es + the LATAM front end
 * instead of falling back to the browser's Web Speech voice.
 *
 * Contract (same rules as ae-voice.js):
 *   - nothing downloads until enable() is called from a tap;
 *   - model files come from Hugging Face at a pinned revision and are SHA-256 checked (web/model.js);
 *   - one receipt per spoken line, text kept as a hash;
 *   - identity does not transfer authority: HUMAN://ROOT.
 *
 * Install: copy this repository's web/ folder next to this file as ./tiny-voca-latam/
 * (workers must be same-origin), then load this script after ae-voice.js.
 *
 * window.AE_VOICE_ES = {enable, isReady, speak, stop, setVoice, status, CREDIT, MODEL_REV}
 *   speak(text, {voice:"F2"|"M2", accent:"es-419"|"es-ES", speed}) → Promise<{ok, engine, voice, duration_s, pcm, sample_rate, wav_sha256, text_sha256}>
 */
(() => {
"use strict";
if (window.AE_VOICE_ES) return;
const SRC = (document.currentScript && document.currentScript.src) || location.href;
const BASE = new URL("tiny-voca-latam/", SRC).href;
const MODEL_REV = "marcosmaceo/tiny-voca-es@9898eae";
const CREDIT = "Voz: tiny-voca-es (marcosmaceo/stdevMac, Apache-2.0) sobre tiny-voca de n4ze3m · front end LATAM tiny-voca-latam (GPL-3.0) · eSpeak NG 1.52.0 (GPL-3.0)";
// Same identities as ae-voice.js. Identity does not transfer authority.
const IDENT = {
  F2: {name: "nous girl", role: "root voice", principal: "HUMAN://ROOT", compute_layer: "human-intent", trained_on: "es-ES (Madrid)"},
  M2: {name: "hermes-agent", role: "build voice", principal: "agent", compute_layer: "agent-runtime", trained_on: "es-ES (Valladolid)"},
};
const S = {state: "idle", error: null, voice: "F2", info: null};
let worker = null, loading = null, seq = 0, pending = new Map(), ctx = null, playing = [];

async function sha256hex(data){
  const b = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const d = await crypto.subtle.digest("SHA-256", b);
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function wav(pcm, rate){
  const v = new DataView(new ArrayBuffer(44 + 2 * pcm.length)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + 2 * pcm.length, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, 2 * rate, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, "data"); v.setUint32(40, 2 * pcm.length, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + 2 * i, Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), true);
  return v.buffer;
}

/** Call from a tap. Resolves when the model is verified and loaded. */
function enable(){
  if (S.state === "ready") return Promise.resolve(S.info);
  if (loading) return loading;
  const AC = window.AudioContext || window.webkitAudioContext; if (AC && !ctx) ctx = new AC();
  if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  S.state = "loading";
  loading = new Promise((resolve, reject) => {
    worker = new Worker(BASE + "worker.js", {type: "module"});
    worker.onmessage = ({data: m}) => {
      if (m.type === "ready") { S.state = "ready"; S.info = m; loading = null; resolve(m); }
      else if (m.type === "status") dispatchEvent(new CustomEvent("ae-voice-es", {detail: m}));
      else if (m.type === "done" || m.type === "error") {
        const p = pending.get(m.id);
        if (!p) { if (m.type === "error" && S.state === "loading") { S.state = "error"; S.error = m.message; loading = null; reject(new Error(m.message)); } return; }
        pending.delete(m.id);
        m.type === "done" ? p.resolve(m) : p.reject(new Error(m.message));
      }
    };
    worker.onerror = (e) => { S.state = "error"; S.error = e.message; loading = null; reject(e); };
    worker.postMessage({type: "load"});
  });
  return loading;
}

async function speak(text, opt = {}){
  text = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!text) return {ok: false, reason: "empty"};
  if (S.state !== "ready") return {ok: false, reason: "not loaded · tap activar voz"};
  const voice = (opt.voice || S.voice) === "M2" ? "M2" : "F2";
  const accent = opt.accent || "es-419";
  const id = ++seq;
  const t0 = performance.now();
  const done = await new Promise((resolve, reject) => {
    pending.set(id, {resolve, reject});
    worker.postMessage({type: "speak", id, text, voice: voice === "M2" ? 1 : 0, speed: opt.speed || 1, accent});
  });
  const pcm = done.audio, rate = done.sampleRate;
  if (opt.play !== false && ctx) {
    stop();
    const buf = ctx.createBuffer(1, pcm.length, rate); buf.copyToChannel(pcm, 0);
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start(); playing.push(src);
  }
  const w = wav(pcm, rate);
  return {ok: true, engine: "tiny-voca-latam", lang: "es", accent, voice, voice_identity: IDENT[voice], model: MODEL_REV,
          phonemizer: "eSpeak NG " + (S.info && S.info.espeak), duration_s: +(pcm.length / rate).toFixed(3), synth_ms: Math.round(performance.now() - t0),
          text_sha256: await sha256hex(text), wav_sha256: await sha256hex(w), pcm, sample_rate: rate, wav: w, action: "TTS://SPEAK"};
}
function stop(){ playing.forEach(s => { try { s.stop(); } catch(_){} }); playing = []; }
function setVoice(v){ S.voice = String(v).toUpperCase() === "M2" ? "M2" : "F2"; return S.voice; }

window.AE_VOICE_ES = Object.freeze({enable, isReady: () => S.state === "ready", speak, stop, setVoice,
  status: () => ({...S}), CREDIT, MODEL_REV, IDENT});
})();
