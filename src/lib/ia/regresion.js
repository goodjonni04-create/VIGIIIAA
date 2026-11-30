// Regresión lineal simple  y = b0 + b1·x  (mínimos cuadrados) + versión por
// descenso por gradiente (cálculo). Se usa para predecir indicadores de la empresa.
import { media } from './estadistica.js'

export function regresionLineal(x, y) {
  const n = x.length
  if (n < 2) return null
  const mx = media(x), my = media(y)
  let sxy = 0, sxx = 0
  x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2 })
  if (!sxx) return null
  const b1 = sxy / sxx
  const b0 = my - b1 * mx
  const pred = x.map((v) => b0 + b1 * v)
  const ssRes = y.reduce((s, v, i) => s + (v - pred[i]) ** 2, 0)
  const ssTot = y.reduce((s, v) => s + (v - my) ** 2, 0)
  const r2 = ssTot ? 1 - ssRes / ssTot : 0
  return {
    b0, b1, r2, r: Math.sign(b1) * Math.sqrt(Math.max(0, r2)),
    rmse: Math.sqrt(ssRes / n), n,
    predecir: (v) => b0 + b1 * v,
  }
}

// Mismo ajuste pero aprendiendo b0, b1 con gradiente descendente (x normalizado).
export function regresionGradiente(x, y, lr = 0.1, epocas = 200) {
  const mx = media(x), sx = Math.sqrt(media(x.map((v) => (v - mx) ** 2))) || 1
  const xn = x.map((v) => (v - mx) / sx)
  let w = 0, b = media(y)
  const perdida = []
  for (let e = 0; e < epocas; e++) {
    let gw = 0, gb = 0, l = 0
    xn.forEach((v, i) => { const err = w * v + b - y[i]; gw += err * v; gb += err; l += err * err })
    w -= (lr * 2 * gw) / x.length
    b -= (lr * 2 * gb) / x.length
    perdida.push(l / x.length)
  }
  const b1 = w / sx
  return { b0: b - b1 * mx, b1, perdida }
}
