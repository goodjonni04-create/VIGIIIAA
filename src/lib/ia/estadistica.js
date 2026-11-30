// Estadística básica: media aritmética, mediana, moda, varianza, desviación
// estándar, percentiles, correlación y probabilidades.
export const suma = (a) => a.reduce((s, v) => s + v, 0)
export const media = (a) => (a.length ? suma(a) / a.length : 0)
export function mediana(a) {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
export function moda(a) {
  const c = new Map()
  a.forEach((v) => c.set(v, (c.get(v) || 0) + 1))
  let best = null, n = 0
  c.forEach((k, v) => { if (k > n) { n = k; best = v } })
  return best
}
// Varianza y desviación muestrales (n-1), igual que pandas / numpy ddof=1
export const varianza = (a) => {
  if (a.length < 2) return 0
  const mu = media(a)
  return suma(a.map((v) => (v - mu) ** 2)) / (a.length - 1)
}
export const desviacion = (a) => Math.sqrt(varianza(a))
export function percentil(a, p) {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  const idx = (p / 100) * (s.length - 1)
  const lo = Math.floor(idx), hi = Math.ceil(idx)
  return s[lo] + (s[hi] - s[lo]) * (idx - lo)
}
export function resumen(a) {
  return {
    n: a.length, media: media(a), mediana: mediana(a), moda: moda(a),
    varianza: varianza(a), desviacion: desviacion(a),
    min: a.length ? Math.min(...a) : 0, max: a.length ? Math.max(...a) : 0,
    q1: percentil(a, 25), q3: percentil(a, 75),
  }
}
export function correlacionPearson(x, y) {
  const mx = media(x), my = media(y)
  let sxy = 0, sxx = 0, syy = 0
  x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; syy += (y[i] - my) ** 2 })
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0
}
export function histograma(a, bins = 8) {
  if (!a.length) return []
  const mn = Math.min(...a), mx = Math.max(...a)
  const w = (mx - mn) / bins || 1
  const out = Array.from({ length: bins }, (_, i) => ({ desde: mn + i * w, hasta: mn + (i + 1) * w, n: 0 }))
  a.forEach((v) => { out[Math.min(bins - 1, Math.floor((v - mn) / w))].n++ })
  return out
}

// ---------- Probabilidades ----------
export const probabilidad = (datos, cumple) => (datos.length ? datos.filter(cumple).length / datos.length : 0)
export function probCondicional(datos, evA, evB) { // P(A | B)
  const b = datos.filter(evB)
  return b.length ? b.filter(evA).length / b.length : 0
}
// Distribución normal (aprox. de erf de Abramowitz-Stegun)
const erf = (x) => {
  const s = Math.sign(x); x = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * x)
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return s * y
}
export const normalCdf = (x, mu, sigma) => 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2)))
// P(X >= k) en una binomial(n, p) — p.ej. probabilidad de >= k alertas en n viajes
const comb = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r }
export const binomialPmf = (n, k, p) => comb(n, k) * p ** k * (1 - p) ** (n - k)
export const binomialAlMenos = (n, k, p) => 1 - Array.from({ length: k }, (_, i) => binomialPmf(n, i, p)).reduce((s, v) => s + v, 0)
