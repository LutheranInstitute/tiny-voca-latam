# laboratorio de voz · tiny-voca-latam

**Un camino de $0 para entrenar voces latinoamericanas abiertas.** Grabas en tu navegador, entrenas en la GPU gratuita
de Kaggle, publicas un modelo ONNX con su SHA-256. Sin servidor propio, sin rentar GPU, sin pagar.

[English](README.md) · **Grabar: <https://lutheraninstitute.github.io/tiny-voca-latam/lab/grabar/>** ·
Cuaderno: [`kaggle/tiny-voca-latam-train.ipynb`](kaggle/tiny-voca-latam-train.ipynb) · [Hoja de ruta](../ROADMAP.md)

> **Ninguna voz se clona sin permiso de la persona.**

## Cómo funciona, de punta a punta

```
1 grabar (navegador)      2 Kaggle Dataset (privado)     3 cuaderno Kaggle (T4, 12 h)        4 publicar
lab/grabar/  ──.zip──▶   tus .zip con consent.json  ──▶  filtro Whisper → rasgos →     ──▶  ONNX + SHA256SUMS
frases.txt               + OpenSLR (descarga directa)    alineación → entrenamiento          + licencia de datos
                                                         └─ guarda /kaggle/working/tvl ─┐     web/model.js (fijado)
                                                            siguiente sesión: --resume ◀┘
```

1. **Grabar.** [`lab/grabar/`](grabar/) muestra una frase a la vez, graba a 48 kHz mono (WAV de 16 bits), recorta el silencio,
   avisa si satura o si se oye muy bajo, y guarda todo **solo en tu navegador** (IndexedDB). Al final exportas un .zip con
   `wavs/`, `metadata.csv` (`file|text|speaker_id|accent|duration`) y `consent.json`. La página no hace ninguna petición fuera
   de su propio sitio (lo impone su `Content-Security-Policy`). Atajos: espacio grabar/parar, P escuchar, R repetir, → siguiente,
   ← anterior, S saltar, E exportar.
2. **Frases.** [`lab/grabar/frases.txt`](grabar/frases.txt): 1 500 frases de Mozilla Common Voice (CC0, 4–15 palabras, sin
   vosotros, todas pronunciables con el front end `es-419`) y 147 preguntas y exclamaciones propias con ¿¡ y vocabulario
   mesoamericano (Xela, Oaxaca, Atitlán, chapín, patojo, atol de elote…), también CC0. Se eligieron con
   [`frases.py`](grabar/frases.py) (semilla fija). Algunas frases de Common Voice tienen giros de España; sáltalas con **S**.
3. **Entrenar.** El cuaderno instala eSpeak NG **1.52.0** (compilado; Ubuntu trae 1.51 y difiere), el código de
   [tiny-voca](https://github.com/n4ze3m/tiny-voca) en la versión en español de
   [stdevMac/tiny-voca](https://github.com/stdevMac/tiny-voca) fijada en `a4bf2bd`, aplica el parche `es-419` de este repo
   (seseo + yeísmo) y el léxico de `web/latam.js` (Oaxaca → uajaca, Xela → shela), y corre los comandos reales de upstream:
   `tiny_voca.prepare`, `tiny_voca.annotate`, `scripts/check_annotations.py`, `tiny_voca.train --resume`, `tiny_voca.export`.
4. **Encadenar sesiones.** Kaggle corta a las 12 h. El entrenamiento guarda `last.pt` antes del corte (`--max-seconds` y
   `--deadline-file` de upstream). Guarda la versión (*Save & Run All*), añade su salida como *Input* de la siguiente y vuelve a
   correr todo: las etapas terminadas se saltan y el entrenamiento sigue con `--resume`.
5. **Publicar.** El cuaderno escribe `tiny-voca-latam.onnx` + `.json`, `SHA256SUMS`, `LICENSE-DATA.txt` y una muestra por voz.
   Para el navegador, se sube a Hugging Face y se fija la revisión y el SHA-256 en `web/model.js`, como en la fase 1.

### Modos del cuaderno

| `MODE` | datos | para qué |
| --- | --- | --- |
| `a` | OpenSLR SLR71/72/73/75 (Chile, Colombia, Perú, Venezuela); SLR61 (Argentina) apagado por defecto | pre-entrenamiento multidialecto: que el modelo aprenda español latinoamericano real |
| `b` | tus grabaciones de `lab/grabar` | ajuste fino desde `runs/latam-a/last.pt` (`--init-from … --new-data`), o desde cero si no hay `a` |
| `ab` | ambos | una sola corrida desde cero |

SLR61 está apagado porque el español rioplatense tiene *sheísmo* (ll/y = ʃ) y el front end `es-419` escribe ʝ: el audio y los
fonemas no coincidirían. México y Guatemala **no** están en OpenSLR; esas voces salen de las grabaciones con consentimiento.

La lista de voces del modelo es parte de su configuración y no puede cambiar después: la primera corrida reserva
`voz-1`…`voz-4` para personas grabadas (`RESERVED_VOICES`).

## Consentimiento

- La página de grabación exige, antes de grabar: nombre o seudónimo, acento (MX, GT, otro LATAM), voz (femenina, masculina,
  otra), **licencia elegida por la persona** (CC0 1.0 o CC BY-SA 4.0) y una casilla de consentimiento explícito
  (mayoría de edad, voz propia, permiso para entrenar y publicar, entendimiento de que lo publicado no se puede retirar de
  copias ajenas, prohibición de suplantación). Todo queda en `consent.json` dentro del .zip, con el texto exacto aceptado.
- El cuaderno **rechaza** cualquier .zip sin `consent.json` con `consent_given: true` y licencia CC0-1.0 o CC-BY-SA-4.0, y
  cualquier fila cuyo `speaker_id` no coincida con el consentimiento.
- **Voces de OpenSLR.** Esas personas publicaron sus grabaciones con CC BY-SA 4.0 para investigación del habla, no dieron un
  permiso explícito para que alguien publique *su voz* como voz sintética. Por nuestra regla, sus voces sirven aquí solo como
  **base de pre-entrenamiento**: no se publican como voces seleccionables. Solo se publican las `voz-N` con consentimiento.
- Sube tus .zip a Kaggle como Dataset **privado**. Publicarlo o no es decisión de cada persona grabada.

## Licencias de los datos

| datos | licencia | consecuencia |
| --- | --- | --- |
| `lab/grabar/frases.txt` parte A | CC0-1.0 (Mozilla Common Voice) | ninguna |
| `lab/grabar/frases.txt` parte B, `frases-propias.txt` | CC0-1.0 (L://) | ninguna |
| OpenSLR SLR61/71/72/73/75 (Google) | CC BY-SA 4.0 | **share-alike**: pesos entrenados con estos datos se publican bajo CC BY-SA 4.0, con atribución a Google y OpenSLR |
| grabaciones `lab/grabar` | CC0-1.0 o CC BY-SA 4.0, según cada persona | si alguna es CC BY-SA, los pesos también CC BY-SA 4.0, con crédito al seudónimo |
| modelos que descarga el cuaderno | Whisper `small` vía faster-whisper (MIT), `facebook/wav2vec2-lv-60-espeak-cv-ft` (Apache-2.0) | se usan, no se redistribuyen |

Si los pesos de un modelo son o no "obra derivada" de su audio de entrenamiento no está resuelto legalmente; aquí se toma la
lectura conservadora y `LICENSE-DATA.txt` lo dice en cada exportación. El código de este repo sigue siendo GPL-3.0-or-later.

## Tiempo, con honestidad

Nada de esto se ha medido todavía en una T4. Son estimaciones a partir de lo que publicó upstream:

- Upstream en español: **104 000 pasos + 20 000 de recocido**, ~0,5–0,7 s/paso en una RTX 4000 Ada (14–20 h); una RTX 4090
  es ~2× más rápida. Una **T4 es bastante más lenta** que ambas; calcula ~1–2,5 s/paso: **~30–75 h de GPU** solo para entrenar.
- Preparación (pitch con `pyin`, ~1,3 s por clip en CPU), filtro Whisper y alineación: varias horas más para decenas de horas
  de audio.
- Kaggle da ~30 h de GPU por semana (la cuota cambia; revísala en tu cuenta) y sesiones de 12 h. El cuaderno usa **una** GPU;
  la segunda T4 queda libre porque upstream no reparte el entrenamiento.
- **Espera semanas de cuota gratuita, no horas:** de 2 a 5 semanas para el pre-entrenamiento `a`, más el ajuste `b`.
- El ajuste fino `b` necesita mucha menos GPU, pero sí horas de grabación: como referencia, upstream usó ~12 h por voz (24,5 h filtradas entre dos voces).
  Una meta razonable para empezar son las 1 647 frases (~2 h) por persona; más es mejor. Es una estimación, no una regla.
- Kaggle guarda ~20 GB de salida por versión. Los rasgos de ~25 h de audio ocupan ~11 GB; si no cabe, limita
  `MAX_SPEAKERS_PER_ARCHIVE`.

## Fases

| fase | qué | estado |
| --- | --- | --- |
| 2.0 | estudio de grabación, frases, cuaderno Kaggle | **hecho** (este directorio); probado solo en CPU, ver abajo |
| 2a | pre-entrenamiento OpenSLR (`MODE="a"`) | por correr en Kaggle |
| 2b | grabar 1–2 personas de México y de Guatemala con consentimiento; ajuste fino (`MODE="b"`) | por grabar |
| 2c | escucha nativa (MX y GT), WER con Whisper, publicación en Hugging Face, fijar en `web/model.js` | después de 2b |

La ruta con voces sintéticas (Qwen3-TTS como maestro en GPU rentada) sigue descrita en el [ROADMAP](../ROADMAP.md) como
alternativa pagada y opcional.

## Qué está probado

- **Grabadora:** Chromium sin interfaz con micrófono falso (`--use-fake-device-for-media-stream
  --use-fake-ui-for-media-stream`) sobre la página publicada: consentimiento, dos frases grabadas, exportación; el .zip trae WAV
  válidos (48 kHz, mono, 16 bits), `metadata.csv` y `consent.json`; cero peticiones fuera del sitio. El micrófono falso da un
  tono a volumen máximo, así que la advertencia de saturación salta, como debe. **No** se probó con voz humana real, Safari ni
  móviles.
- **Cuaderno:** JSON validado con `nbformat`. En CPU (sin GPU) con `TVL_DRY_RUN=1`: eSpeak NG 1.52.0 + parche `es-419` +
  upstream `a4bf2bd`; 10 clips reales de SLR71 leídos por rango HTTP; filtro Whisper (7 pasan); `prepare`; `annotate`
  (6 de 7 aceptados); 4 pasos de entrenamiento, una segunda "sesión" con `--resume`, la rama `--init-from --new-data` del modo
  `b`; exportación ONNX con SHA-256 (cargada con onnxruntime). **No probado:** instalación en Kaggle, GPU, fase adversarial
  (empieza en el paso 8 000), descargas completas, velocidad, calidad de voz.

## Archivos

```
lab/grabar/index.html          estudio de grabación (GitHub Pages)
lab/grabar/frases.txt          1 647 frases (CC0)
lab/grabar/frases-propias.txt  las 147 frases propias (CC0)
lab/grabar/frases.py           cómo se eligieron
lab/kaggle/tiny-voca-latam-train.ipynb   cuaderno de entrenamiento
```
