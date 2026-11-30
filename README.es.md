# tiny-voca-latam

**Voz pequeña en español latinoamericano que corre en tu navegador.**
4,5 millones de parámetros, sin servidor, sin cuenta. Hecha sobre [tiny-voca](https://github.com/n4ze3m/tiny-voca)
y el modelo en español [tiny-voca-es](https://huggingface.co/marcosmaceo/tiny-voca-es).

[English](README.md) · **Demo: <https://lutheraninstitute.github.io/tiny-voca-latam/web/>** · [Hoja de ruta](ROADMAP.md) ·
**Laboratorio de voz: [grabar](https://lutheraninstitute.github.io/tiny-voca-latam/lab/grabar/) · [cómo funciona](lab/README.es.md)**

> L:// Instituto Luterano Latinoamericano · #opensourceware · *Make something agents want.*

## Qué es

No existía un tiny-voca latinoamericano. El modelo abierto en español, tiny-voca-es, se entrenó
con castellano de España (voces de Madrid y Valladolid, con *distinción*: "hacemos" con θ).
tiny-voca-latam conserva ese modelo y cambia lo que se le pide decir:

| regla | cambio | ejemplo |
| --- | --- | --- |
| seseo | θ → s | ha**c**emos, **z**apato, **c**inco |
| yeísmo | ʎ → ʝ | ca**ll**e, **ll**ave |
| léxico | la *x* mesoamericana | Oaxaca → wa'xaka, Texas → 'texas, Xalapa, Xela → 'ʃela, Mixco → 'miʃko |

Las reglas trabajan sobre los fonemas de eSpeak NG 1.52.0 (la misma versión con que se entrenó el
modelo) y todo lo que producen ya está en el inventario de 61 símbolos del modelo. El modelo nunca
recibe un símbolo que no conoce.

```
"Hola, ¿cómo estás? Hoy hacemos un mundo."
es-ES : o l a , ¿ k o m o  e s t a s ? oɪ  a θ e m o s  u n  m u n d o .
es-419: o l a , ¿ k o m o  e s t a s ? oɪ  a s e m o s  u n  m u n d o .
```

## Voces de novo · æ-F1 y æ-M1

Dos **voces sintéticas que no pertenecen a ninguna persona**, hechas sin grabar ni clonar a nadie
(*Ninguna voz se clona sin permiso de la persona*). Salen solo de lo que ya está dentro de
tiny-voca-es: sus dos voces propias, F2 y M2, que a su vez se diseñaron a partir de descripciones
de texto (Qwen3-TTS VoiceDesign) y no son grabaciones de personas reales (ver la ficha del modelo).

| voz | receta (`voices/denovo/`) | tono mediano | voz propia más cercana, similitud de hablante\* | CER Whisper-base\*\* |
| --- | --- | ---: | ---: | ---: |
| **æ-F1 · voz de novo (mujer)** | [`ae-F1.json`](voices/denovo/ae-F1.json): 0,75 F2 + 0,25 M2, desplazamiento 2,0 en la tabla de tramas, semilla 312 | 224 Hz | F2 0,785 (0,807 con el mismo tono) | 0,093 |
| **æ-M1 · voz de novo (hombre)** | [`ae-M1.json`](voices/denovo/ae-M1.json): 0,25 F2 + 0,75 M2, desplazamiento 1,9, semilla 412, velocidad 0,95 | 121 Hz | M2 0,769 (0,798 con el mismo tono) | 0,090 |

\* coseno de resemblyzer (GE2E) sobre 6 frases; F2 vs M2 = 0,59, la misma voz dos veces ≈ 0,99; umbral de casi-duplicado
0,85 (criterio propio). \*\* F2 0,048 y M2 0,032 en las mismas frases. **Todavía nadie las ha escuchado con el oído.**

**Cómo.** El modelo elige la voz con dos tablas de vectores, `model.voices.weight` (codificador de fonemas) y
`model.frame_voices.weight` (tono, energía y onda por trama), de 2 × 192. Una voz de novo es una fila más en cada una:
una mezcla ponderada de las filas de F2 y M2 y, en la tabla de tramas, un desplazamiento en una dirección ortogonal a
ambas (con semilla, reproducible). [`tools/denovo.py`](tools/denovo.py) construye las filas, las revisa y escribe la receta
JSON con las filas y su SHA-256. El navegador ([`web/denovo.js`](web/denovo.js)) añade las dos filas al modelo fijado y
verificado, en memoria: **no se descarga ni se redistribuye otro modelo**. Node hace lo mismo.

```bash
python tools/denovo.py build && python tools/denovo.py check   # las filas se regeneran; las de trama, lejos de F2/M2
python tools/denovo.py audio                                   # control de similitud de hablante + Whisper (CPU)
node tools/render.mjs --voice ae-F1 --text "¿A qué hora sale la camioneta para Xela?" --out xela.wav
```

**Licencia.** Las filas derivan de los pesos de tiny-voca-es (Apache-2.0); las recetas y el código son GPL-3.0 o posterior.
Los nombres «æ-F1» / «æ-M1» son provisionales: se pueden cambiar.

## Límites, con honestidad

- **Fase 1 = voces entrenadas en Madrid con un mapa de pronunciación latinoamericano.** Los
  sonidos son de Latinoamérica; la entonación, el ritmo y el timbre siguen siendo de las voces de
  España que aprendió el modelo. Todavía no es una voz mexicana ni guatemalteca.
- Las voces latinoamericanas de verdad (México, Centroamérica con Guatemala, LATAM neutro) son la
  [fase 2](ROADMAP.md): **todavía no entrenadas**. La fase 2 ya tiene un **camino de $0**: el
  [laboratorio de voz](lab/README.es.md) graba voces con consentimiento en el navegador y entrena en la GPU gratuita
  de Kaggle (semanas de cuota gratuita, no horas).
- Fonemas raros (la ʃ de Xela o Mixco) casi no aparecían en los datos castellanos y pueden sonar más débiles.
- La demo descarga unos 22 MB la primera vez (el modelo desde Hugging Face y ONNX Runtime desde
  jsDelivr), solo después de tocar **Activar voz**. El texto nunca sale de tu dispositivo.

## Cómo usarla

**Navegador:** abre la [demo](https://lutheraninstitute.github.io/tiny-voca-latam/web/), toca
*Activar voz*, escribe y *Hablar*. Cambia entre **es-419 / es-ES** para oír la diferencia.

**En tu página:**

```js
import { createEspeak } from "./web/espeak/espeak.js";
import { phonemize } from "./web/latam.js";

const espeak = await createEspeak("./web/espeak/");
const fonemas = phonemize("Hoy hacemos un mundo.", espeak.phonemize, { accent: "es-419" });
// fonemas.ids / fonemas.stress → entradas `tokens` / `stress` del ONNX de tiny-voca-es (ver web/worker.js)
```

**CLI y pruebas en Node** (genera WAV con el mismo eSpeak WASM y onnxruntime-node):

```bash
cd tools && npm install
npm test                       # inventario, sin θ, léxico, audio F2/M2 × es-ES/es-419, æ-F1/æ-M1
node render.mjs --text "Vamos de Oaxaca a Xela." --voice M2 --accent es-419 --out xela.wav
node render.mjs --samples ../samples
```

**Voz del æ LAB:** el adaptador `lang=es` está en [`integrations/ae-voice/`](integrations/ae-voice/).

**Presta tu voz (fase 2):** [lab/grabar](https://lutheraninstitute.github.io/tiny-voca-latam/lab/grabar/) graba frase por
frase en tu navegador, con pantalla de consentimiento y la licencia que tú eliges (CC0 o CC BY-SA 4.0), y exporta un .zip.
No se sube nada. *Ninguna voz se clona sin permiso de la persona.* Entrenamiento: [`lab/kaggle/`](lab/kaggle/).

## Verificado (2026-11-29)

- Los archivos del modelo coinciden con su SHA-256 fijado; la tabla de símbolos del modelo es igual a la del front end (61).
- eSpeak NG en WASM produce exactamente lo mismo que `espeak-ng` 1.52.0 nativo en el corpus de prueba.
- La salida es-419 de la frase de referencia no tiene θ; el corpus no tiene θ, ni ʎ, ni ids fuera de rango.
- F2 y M2 leen la frase de referencia en ambos acentos (audio no silencioso y válido).
- æ-F1 y æ-M1 (2026-11-30): las filas se regeneran bit a bit; Python, Node y Chromium sin interfaz dan audio de la misma
  duración con correlación ≈ 0,98 (el modelo sortea ruido dentro del grafo, así que nunca es idéntico).

## Créditos

- **tiny-voca** de Muhammed Nazeem ([n4ze3m](https://github.com/n4ze3m/tiny-voca)), Apache-2.0: la arquitectura y la receta.
- **tiny-voca-es** de [marcosmaceo](https://huggingface.co/marcosmaceo/tiny-voca-es) /
  [stdevMac](https://github.com/stdevMac/tiny-voca), Apache-2.0: el modelo en español, el front end y el eSpeak en WASM.
- **eSpeak NG** ([espeak-ng](https://github.com/espeak-ng/espeak-ng)), GPL-3.0 o posterior.
- ONNX Runtime (MIT). Frases de Mozilla Common Voice (CC0) en `lab/grabar/frases.txt`.
- Datos de entrenamiento del laboratorio (los descarga el cuaderno, no están en este repo): OpenSLR SLR61/71/72/73/75 de
  Google, CC BY-SA 4.0.

Sin afiliación ni respaldo de ninguno de ellos. Ver [NOTICE.md](NOTICE.md).

## Licencia

GPL-3.0 o posterior ([LICENSE](LICENSE)), porque la demo incluye eSpeak NG compilado a WebAssembly.
Los archivos Apache-2.0 incluidos conservan su licencia; el modelo es Apache-2.0 y no se redistribuye aquí.

## Cita

```bibtex
@software{mendez_tiny_voca_latam_2026,
  author  = {Méndez, Yael},
  title   = {tiny-voca-latam: tiny Latin American Spanish TTS in the browser},
  year    = {2026},
  url     = {https://github.com/LutheranInstitute/tiny-voca-latam},
  note    = {Instituto Luterano Latinoamericano. Built on tiny-voca (n4ze3m) and tiny-voca-es (marcosmaceo / stdevMac).}
}
```

Cita también [tiny-voca](https://github.com/n4ze3m/tiny-voca) y
[tiny-voca-es](https://github.com/stdevMac/tiny-voca/blob/main/CITATION.cff).
