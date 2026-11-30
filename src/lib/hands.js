import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

let landmarkerPromise = null

export function loadHandModel() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      console.log('[VIGÍA] cargando HandLandmarker…')
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      )
      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          // Modelo oficial de Google, funciona bien incluso a 1-2m de distancia
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        // 0.5 = equilibrio entre sensibilidad y falsos positivos.
        // (Con 0.3 el modelo "veía manos" en narices, bocas y lentes.)
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })
      console.log('[VIGÍA] HandLandmarker listo')
      return landmarker
    })()
  }
  return landmarkerPromise
}

// Detecta manos en un <video>. Devuelve [{ x, y, width, height, score }]
// en píxeles del video.
export async function detectHands(video) {
  const landmarker = await loadHandModel()
  const now = performance.now()
  let result
  try {
    result = landmarker.detectForVideo(video, now)
  } catch (e) {
    console.error('[VIGÍA] detectForVideo falló:', e)
    throw e
  }
  const vw = video.videoWidth || 640
  const vh = video.videoHeight || 480
  const out = []
  const lists = result?.landmarks || []
  const handedness = result?.handedness || []
  for (let i = 0; i < lists.length; i++) {
    const pts = lists[i]
    if (!pts || !pts.length) continue
    // MediaPipe devuelve coordenadas normalizadas 0-1 → pasar a píxeles
    const xs = pts.map((p) => p.x * vw)
    const ys = pts.map((p) => p.y * vh)
    const x0 = Math.min(...xs)
    const x1 = Math.max(...xs)
    const y0 = Math.min(...ys)
    const y1 = Math.max(...ys)
    // Margen amplio para que el cuadro se vea aunque la mano esté lejos/pequeña
    const padX = (x1 - x0) * 0.35 + 14
    const padY = (y1 - y0) * 0.35 + 14
    const h = handedness[i]?.[0]
    const score = typeof h?.score === 'number' ? h.score : 0.85
    out.push({
      x: Math.max(0, x0 - padX),
      y: Math.max(0, y0 - padY),
      width: x1 - x0 + padX * 2,
      height: y1 - y0 + padY * 2,
      score: Math.min(1, Math.max(0.3, score)),
    })
  }
  return out
}

// Elimina "manos" detectadas dentro del rostro (nariz, boca, lentes, mentón).
// Una mano real levantada o al lado de la cara apenas se solapa con ella;
// en cambio el falso positivo de la nariz vive >50% dentro de la cara.
// Recibe cajas en píxeles del video: hands [{x,y,width,height,score}],
// faces [{x,y,width,height}]. Devuelve las manos válidas.
export function suppressFaceOverlappedHands(hands, faces) {
  if (!hands.length || !faces.length) return hands
  return hands.filter((h) => {
    const hArea = Math.max(1, h.width * h.height)
    for (const f of faces) {
      const ix0 = Math.max(h.x, f.x)
      const iy0 = Math.max(h.y, f.y)
      const ix1 = Math.min(h.x + h.width, f.x + f.width)
      const iy1 = Math.min(h.y + h.height, f.y + f.height)
      const iw = ix1 - ix0
      const ih = iy1 - iy0
      if (iw <= 0 || ih <= 0) continue
      const overlapRatio = (iw * ih) / hArea
      // Centro de la mano dentro de la cara + mano no más grande que la cara
      const cx = h.x + h.width / 2
      const cy = h.y + h.height / 2
      const centerInside =
        cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height
      const handSmaller = hArea < f.width * f.height * 1.2
      if (overlapRatio > 0.4 || (centerInside && handSmaller)) return false
    }
    return true
  })
}
