// Visión computacional en el navegador (equivalente a cv2 en Python):
// escala de grises → desenfoque → bordes de Sobel → color dominante.
export function procesarImagen(img, maxW = 480) {
  const esc = Math.min(1, maxW / img.width)
  const w = Math.max(1, Math.round(img.width * esc)), h = Math.max(1, Math.round(img.height * esc))
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, w, h)
  const src = ctx.getImageData(0, 0, w, h)
  const g = new Float32Array(w * h)
  let r = 0, gr = 0, b = 0
  for (let i = 0; i < w * h; i++) {
    const R = src.data[i * 4], G = src.data[i * 4 + 1], B = src.data[i * 4 + 2]
    g[i] = 0.299 * R + 0.587 * G + 0.114 * B
    r += R; gr += G; b += B
  }
  // Desenfoque 3x3 (reduce ruido, como cv2.GaussianBlur)
  const bl = new Float32Array(w * h)
  const k = [1, 2, 1, 2, 4, 2, 1, 2, 1]
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    let s = 0, n = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += g[(y + j) * w + x + i] * k[n++]
    bl[y * w + x] = s / 16
  }
  // Sobel
  const out = ctx.createImageData(w, h)
  let bordes = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = (j, i) => bl[(y + j) * w + x + i]
    const gx = -p(-1, -1) - 2 * p(0, -1) - p(1, -1) + p(-1, 1) + 2 * p(0, 1) + p(1, 1)
    const gy = -p(-1, -1) - 2 * p(-1, 0) - p(-1, 1) + p(1, -1) + 2 * p(1, 0) + p(1, 1)
    const m = Math.min(255, Math.hypot(gx, gy))
    const o = (y * w + x) * 4
    out.data[o] = out.data[o + 1] = out.data[o + 2] = m
    out.data[o + 3] = 255
    if (m > 80) bordes++
  }
  const n = w * h
  return {
    w, h, original: src, bordes: out,
    porcentajeBorde: (bordes / n) * 100,
    colorPromedio: [Math.round(r / n), Math.round(gr / n), Math.round(b / n)],
    brillo: g.reduce((s, v) => s + v, 0) / n,
  }
}
