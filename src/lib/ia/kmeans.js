// Segmentación de datos con aprendizaje NO supervisado: K-means con
// inicialización k-means++ y varias reinicializaciones. Sin etiquetas previas.
import { media, desviacion } from './estadistica.js'

function rng(seed) { // mulberry32: resultados repetibles
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const d2 = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0)

export function estandarizar(filas) {
  const cols = filas[0].map((_, j) => filas.map((f) => f[j]))
  const mu = cols.map(media)
  const sd = cols.map((c) => desviacion(c) || 1)
  return { Z: filas.map((f) => f.map((v, j) => (v - mu[j]) / sd[j])), mu, sd }
}

function unaCorrida(Z, k, rand, maxIt = 100) {
  // k-means++
  const cent = [Z[Math.floor(rand() * Z.length)]]
  while (cent.length < k) {
    const d = Z.map((p) => Math.min(...cent.map((c) => d2(p, c))))
    const total = d.reduce((s, v) => s + v, 0)
    let r = rand() * total, i = 0
    while (i < d.length - 1 && (r -= d[i]) > 0) i++
    cent.push(Z[i])
  }
  let C = cent.map((c) => [...c]), etiquetas = new Array(Z.length).fill(-1)
  for (let it = 0; it < maxIt; it++) {
    let cambio = false
    Z.forEach((p, i) => {
      let best = 0, bd = Infinity
      C.forEach((c, j) => { const dd = d2(p, c); if (dd < bd) { bd = dd; best = j } })
      if (etiquetas[i] !== best) { etiquetas[i] = best; cambio = true }
    })
    C = C.map((c, j) => {
      const m = Z.filter((_, i) => etiquetas[i] === j)
      return m.length ? c.map((_, d) => media(m.map((p) => p[d]))) : c
    })
    if (!cambio) break
  }
  const inercia = Z.reduce((s, p, i) => s + d2(p, C[etiquetas[i]]), 0)
  return { etiquetas, C, inercia }
}

export function kmeans(filas, k = 3, { corridas = 10, seed = 42 } = {}) {
  const { Z, mu, sd } = estandarizar(filas)
  const rand = rng(seed)
  let mejor = null
  for (let i = 0; i < corridas; i++) {
    const r = unaCorrida(Z, Math.min(k, Z.length), rand)
    if (!mejor || r.inercia < mejor.inercia) mejor = r
  }
  // Centroides de vuelta a las unidades originales
  const centroides = mejor.C.map((c) => c.map((v, j) => v * sd[j] + mu[j]))
  return { etiquetas: mejor.etiquetas, centroides, inercia: mejor.inercia }
}

// Método del codo: inercia para k = 1..kMax
export const codo = (filas, kMax = 7) => Array.from({ length: kMax }, (_, i) => kmeans(filas, i + 1, { corridas: 6 }).inercia)
