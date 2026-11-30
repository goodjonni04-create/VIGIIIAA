// Detecta el color de tu gorra usando el rostro como referencia:
// la gorra siempre está en la franja justo encima de la cara.
// Procedimiento: recorta esa franja, excluye píxeles de piel (frente),
// clasifica cada píxel por tono y devuelve el color dominante en español.

// Regla clásica de piel (RGB): robusta para excluir la frente del muestreo.
function isSkin(r, g, b) {
  return r > 95 && g > 40 && b > 20 && Math.max(r, g, b) - Math.min(r, g, b) > 15 && Math.abs(r - g) > 15 && r > g && r > b
}

function rgbToHsv(r, g, b) {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
    else if (max === g) h = ((b - r) / d + 2) * 60
    else h = ((r - g) / d + 4) * 60
  }
  const s = max === 0 ? 0 : d / max
  return { h, s, v: max * 255 }
}

// Nombre en español + hex representativo para el tono promedio.
// ORDEN IMPORTA: primero el valor (brillo), después la saturación y al final
// el tono. En píxeles casi negros el tono es puro ruido del sensor
// (un negro azulado daba "celeste"), así que van directo a "negra".
function nameForHsv(h, s, v, r, g, b) {
  if (v < 70) return { name: 'negra', hex: '#1c1c1e' }
  if (s < 0.22) {
    if (v > 200) return { name: 'blanca', hex: '#f2f2f2' }
    return { name: 'gris', hex: '#8e8e93' }
  }
  if (h < 12 || h >= 345) return { name: 'roja', hex: '#e5484d' }
  if (h < 30) return { name: 'naranja', hex: '#f76b15' }
  if (h < 45 && s > 0.5 && v > 150) return { name: 'amarilla', hex: '#ffd60a' }
  if (h < 45) return { name: 'marrón', hex: '#8d5a2b' }
  if (h < 75) return { name: 'amarilla', hex: '#ffd60a' }
  if (h < 165) return { name: 'verde', hex: '#30a46c' }
  if (h < 195) return { name: 'celeste', hex: '#12a594' }
  if (h < 250) return { name: 'azul', hex: '#3e63dd' }
  if (h < 290) return { name: 'morada', hex: '#8e4ec6' }
  // 290-345: rosado vs fucsia según saturación/valor
  if (s > 0.55 && v > 150) return { name: 'fucsia', hex: '#d6409f' }
  return { name: 'rosada', hex: '#e38bce' }
}

let sampleCanvas = null

// Devuelve { name, hex, confidence, box } o null (sin rostro / sin píxeles válidos).
// faceBox en píxeles del video: {x, y, width, height}.
export function estimateCapColor(video, faceBox) {
  const vw = video.videoWidth
  const vh = video.videoHeight
  if (!vw || !vh || !faceBox) return null

  // Franja de la gorra: centro de la cara, desde 50% de la altura
  // de la cara por encima hasta casi el borde superior del rostro.
  // (Estrecha y pegada a la cabeza para no muestrear la pared de fondo.)
  const x0 = Math.max(0, faceBox.x + faceBox.width * 0.2)
  const x1 = Math.min(vw, faceBox.x + faceBox.width * 0.8)
  const y1 = Math.max(0, faceBox.y - faceBox.height * 0.04)
  const y0 = Math.max(0, faceBox.y - faceBox.height * 0.5)
  if (x1 - x0 < 24 || y1 - y0 < 12) return null

  const W = 48
  const H = 24
  if (!sampleCanvas) sampleCanvas = document.createElement('canvas')
  if (sampleCanvas.width !== W || sampleCanvas.height !== H) {
    sampleCanvas.width = W
    sampleCanvas.height = H
  }
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(video, x0, y0, x1 - x0, y1 - y0, 0, 0, W, H)
  const data = ctx.getImageData(0, 0, W, H).data

  // Votos por color (excluyendo piel de la frente)
  const votes = {}
  let valid = 0
  let sumR = 0
  let sumG = 0
  let sumB = 0
  for (let i = 0; i < W * H; i++) {
    const r = data[i * 4]
    const g = data[i * 4 + 1]
    const b = data[i * 4 + 2]
    if (isSkin(r, g, b)) continue
    const { h, s, v } = rgbToHsv(r, g, b)
    // Sombras muy profundas de la visera: solo cuentan si hay bastante luz
    // en el resto; si casi todo es sombra, igual se vota (gorra negra real).
    const { name } = nameForHsv(h, s, v, r, g, b)
    votes[name] = (votes[name] || 0) + 1
    valid++
    sumR += r
    sumG += g
    sumB += b
  }
  if (valid < W * H * 0.15) return null

  let best = null
  let bestN = 0
  for (const [name, n] of Object.entries(votes)) {
    if (n > bestN) {
      bestN = n
      best = name
    }
  }
  const confidence = bestN / valid
  const avg = { r: sumR / valid, g: sumG / valid, b: sumB / valid }
  const { hex } = nameForHsv(...Object.values(rgbToHsv(avg.r, avg.g, avg.b)), avg.r, avg.g, avg.b)

  return {
    name: best,
    hex,
    confidence,
    box: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 },
  }
}
