import { FilesetResolver, ObjectDetector } from '@mediapipe/tasks-vision'

// ============================================================
// DETECCIÓN DE OBJETOS PARA EL COPILOTO DE VÍA
//
// Se usa EfficientDet-Lite2 de MediaPipe (COCO, 80 clases), notablemente más
// preciso que el SSD-MobileNet "lite" de COCO-SSD, que es el que confundía
// personas con perros. Si Lite2 no carga, cae a Lite0.
//
// Además del modelo, se aplican 4 filtros propios para reducir errores:
//  1. Solo clases relevantes para conducir (no "sandwich", "silla"…).
//  2. Umbral mínimo por clase (más exigente con animales).
//  3. Supresión entre clases: si dos cajas se solapan, gana la de mayor
//     puntaje; y un animal solapado con una persona se descarta.
//  4. Confirmación temporal: un objeto debe verse en 2 de los últimos 3
//     cuadros y su etiqueta se decide por voto ponderado (sin parpadeo).
// ============================================================

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODELS = [
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/float32/1/efficientdet_lite2.tflite',
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite',
]

// clase COCO -> { es: nombre, min: umbral mínimo, riesgo: 0-3 }
export const ROAD_CLASSES = {
  person: { es: 'Peatón', min: 0.4, risk: 3 },
  bicycle: { es: 'Bicicleta', min: 0.45, risk: 3 },
  motorcycle: { es: 'Moto', min: 0.45, risk: 3 },
  car: { es: 'Auto', min: 0.45, risk: 2 },
  bus: { es: 'Bus', min: 0.45, risk: 2 },
  truck: { es: 'Camión', min: 0.45, risk: 2 },
  'traffic light': { es: 'Semáforo', min: 0.45, risk: 1 },
  'stop sign': { es: 'Señal de PARE', min: 0.5, risk: 2 },
  dog: { es: 'Perro', min: 0.6, risk: 2 },
  cat: { es: 'Gato', min: 0.6, risk: 1 },
  horse: { es: 'Caballo', min: 0.6, risk: 2 },
  cow: { es: 'Vaca', min: 0.6, risk: 2 },
}
const ANIMALS = new Set(['dog', 'cat', 'horse', 'cow'])
const RISK_CLASSES = ['person', 'bicycle', 'motorcycle', 'car', 'bus', 'truck', 'traffic light', 'stop sign', 'dog', 'cat', 'horse', 'cow']

let detectorPromise = null

export function loadObjectModel() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM)
      let lastError
      for (const url of MODELS) {
        for (const delegate of ['GPU', 'CPU']) {
          try {
            return await ObjectDetector.createFromOptions(vision, {
              baseOptions: { modelAssetPath: url, delegate },
              runningMode: 'VIDEO',
              scoreThreshold: 0.35, // piso bajo; el filtro fino es por clase
              maxResults: 20,
              categoryAllowlist: RISK_CLASSES,
            })
          } catch (e) {
            lastError = e
            console.warn('[VIGÍA] ObjectDetector falló con', url.split('/').slice(-1)[0], delegate, e)
          }
        }
      }
      throw lastError
    })().catch((e) => {
      detectorPromise = null
      throw e
    })
  }
  return detectorPromise
}

function iou(a, b) {
  const x0 = Math.max(a.x, b.x)
  const y0 = Math.max(a.y, b.y)
  const x1 = Math.min(a.x + a.w, b.x + b.w)
  const y1 = Math.min(a.y + a.h, b.y + b.h)
  const inter = Math.max(0, x1 - x0) * Math.max(0, y1 - y0)
  const union = a.w * a.h + b.w * b.h - inter
  return union > 0 ? inter / union : 0
}

// Fracción del área de `a` que queda dentro de `b`.
function containment(a, b) {
  const x0 = Math.max(a.x, b.x)
  const y0 = Math.max(a.y, b.y)
  const x1 = Math.min(a.x + a.w, b.x + b.w)
  const y1 = Math.min(a.y + a.h, b.y + b.h)
  const inter = Math.max(0, x1 - x0) * Math.max(0, y1 - y0)
  return a.w * a.h > 0 ? inter / (a.w * a.h) : 0
}

// Filtros 1–3 sobre una sola predicción del modelo.
function cleanDetections(raw) {
  const items = []
  for (const d of raw) {
    const cat = d.categories?.[0]
    const cfg = cat && ROAD_CLASSES[cat.categoryName]
    if (!cfg || cat.score < cfg.min || !d.boundingBox) continue
    const bb = d.boundingBox
    items.push({ cls: cat.categoryName, score: cat.score, x: bb.originX, y: bb.originY, w: bb.width, h: bb.height })
  }
  items.sort((a, b) => b.score - a.score)
  const kept = []
  for (const it of items) {
    let drop = false
    for (const k of kept) {
      const overlap = iou(it, k)
      // mismo objeto con dos etiquetas (persona vs. perro): gana el mayor puntaje
      if (overlap > 0.55 && it.cls !== k.cls) drop = true
      // duplicado de la misma clase
      if (overlap > 0.6 && it.cls === k.cls) drop = true
      // animal casi dentro de una persona = falso positivo típico
      if (ANIMALS.has(it.cls) && k.cls === 'person' && containment(it, k) > 0.5) drop = true
      if (drop) break
    }
    if (!drop) kept.push(it)
  }
  return kept
}

// Filtro 4: seguimiento simple por solapamiento + voto de etiqueta.
export function createTracker() {
  let tracks = []
  let nextId = 1
  return function update(raw) {
    const dets = cleanDetections(raw)
    const used = new Set()
    for (const t of tracks) {
      let best = null
      let bestIou = 0.3
      dets.forEach((d, i) => {
        if (used.has(i)) return
        const v = iou(t.box, d)
        if (v > bestIou) { bestIou = v; best = i }
      })
      if (best !== null) {
        used.add(best)
        const d = dets[best]
        t.box = { x: d.x, y: d.y, w: d.w, h: d.h }
        t.hits = Math.min(t.hits + 1, 6)
        t.miss = 0
        t.votes[d.cls] = (t.votes[d.cls] || 0) + d.score
        t.score = t.score * 0.6 + d.score * 0.4
      } else {
        t.miss++
      }
    }
    dets.forEach((d, i) => {
      if (used.has(i)) return
      tracks.push({ id: nextId++, box: { x: d.x, y: d.y, w: d.w, h: d.h }, hits: 1, miss: 0, votes: { [d.cls]: d.score }, score: d.score })
    })
    tracks = tracks.filter((t) => t.miss < 3)
    // confirmado: visto ≥2 veces (o con puntaje muy alto de inmediato)
    return tracks
      .filter((t) => t.miss === 0 && (t.hits >= 2 || t.score >= 0.8))
      .map((t) => {
        const cls = Object.entries(t.votes).sort((a, b) => b[1] - a[1])[0][0]
        return { id: t.id, cls, es: ROAD_CLASSES[cls].es, risk: ROAD_CLASSES[cls].risk, score: t.score, ...t.box }
      })
  }
}

export async function detectRoadObjects(video) {
  const detector = await loadObjectModel()
  const result = detector.detectForVideo(video, performance.now())
  return result?.detections || []
}
