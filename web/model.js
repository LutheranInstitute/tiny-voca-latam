// The one model this project runs: marcosmaceo/tiny-voca-es (Apache-2.0),
// pinned to a Hugging Face revision and checked byte for byte with SHA-256.
// A new model is a new revision here, never a silent swap.
// SPDX-License-Identifier: GPL-3.0-or-later
export const MODEL = Object.freeze({
  repo: "marcosmaceo/tiny-voca-es",
  revision: "9898eaef9b245d7a5240156eed919ee1bd2a9b84",
  base: "https://huggingface.co/marcosmaceo/tiny-voca-es/resolve/9898eaef9b245d7a5240156eed919ee1bd2a9b84/",
  files: Object.freeze({
    onnx: Object.freeze({ name: "tiny-voca-es.onnx", bytes: 21383998, sha256: "b4a9ca3becb9c7e6138c96ca8f7dceae760ccccf9305fbea9a6990667ff23a6c" }),
    config: Object.freeze({ name: "tiny-voca-es.json", sha256: "bec46d85ccf80f746f7052c8532c9e74d04c00763831620c47f5442b52afc05f" }),
  }),
  frontendFingerprint: "54572700c27c1563f4a58567cd3ec1b8b26e14b77ec670bf912b612b9e7623fa",
  espeakVersion: "1.52.0",
  voices: Object.freeze({ F2: 0, M2: 1 }),
});
