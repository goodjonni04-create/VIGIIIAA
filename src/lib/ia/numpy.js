// "NumPy" de VIGÍA: vectores, matrices, álgebra lineal y cálculo en JavaScript puro.
// Hace en el navegador lo mismo que numpy en python/vigia_ia.py (se comparan en el panel).

// ---------- Vectores ----------
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
export const norma = (a) => Math.sqrt(dot(a, a))
export const sumaV = (a, b) => a.map((v, i) => v + b[i])
export const restaV = (a, b) => a.map((v, i) => v - b[i])
export const escalarV = (a, k) => a.map((v) => v * k)
export const anguloGrados = (a, b) => (Math.acos(dot(a, b) / (norma(a) * norma(b))) * 180) / Math.PI

// ---------- Matrices (arreglos de filas) ----------
export const transpuesta = (M) => M[0].map((_, j) => M.map((f) => f[j]))
export const matmul = (A, B) => {
  const Bt = transpuesta(B)
  return A.map((f) => Bt.map((c) => dot(f, c)))
}
export const identidad = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))

// Gauss-Jordan con pivoteo parcial. Devuelve { inversa, det } (inversa = null si es singular).
export function inversaYDet(M) {
  const n = M.length
  const A = M.map((f, i) => [...f, ...identidad(n)[i]])
  let det = 1
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    if (Math.abs(A[p][c]) < 1e-12) return { inversa: null, det: 0 }
    if (p !== c) { [A[p], A[c]] = [A[c], A[p]]; det = -det }
    const piv = A[c][c]
    det *= piv
    A[c] = A[c].map((v) => v / piv)
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const k = A[r][c]
      A[r] = A[r].map((v, j) => v - k * A[c][j])
    }
  }
  return { inversa: A.map((f) => f.slice(n)), det }
}

// Resuelve A·x = b (ecuaciones normales de la regresión)
export function resolver(A, b) {
  const { inversa } = inversaYDet(A)
  return inversa ? inversa.map((f) => dot(f, b)) : null
}

// ---------- Estadística matricial ----------
const media = (a) => a.reduce((s, v) => s + v, 0) / a.length
export function covarianza(M) { // M: filas = observaciones, columnas = variables
  const cols = transpuesta(M)
  const mu = cols.map(media)
  const p = cols.length, n = M.length
  return Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) =>
    cols[i].reduce((s, v, k) => s + (v - mu[i]) * (cols[j][k] - mu[j]), 0) / (n - 1)))
}
export function correlacion(M) {
  const C = covarianza(M)
  return C.map((f, i) => f.map((v, j) => v / Math.sqrt(C[i][i] * C[j][j])))
}

// Autovalores de una matriz simétrica (método de Jacobi), de mayor a menor.
export function autovaloresSimetrica(S, iters = 60) {
  const n = S.length
  const A = S.map((f) => [...f])
  for (let it = 0; it < iters; it++) {
    let p = 0, q = 1, max = 0
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.abs(A[i][j]) > max) { max = Math.abs(A[i][j]); p = i; q = j }
    if (max < 1e-10) break
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p])
    const c = Math.cos(th), s = Math.sin(th)
    for (let k = 0; k < n; k++) {
      const akp = A[k][p], akq = A[k][q]
      A[k][p] = c * akp - s * akq
      A[k][q] = s * akp + c * akq
    }
    for (let k = 0; k < n; k++) {
      const apk = A[p][k], aqk = A[q][k]
      A[p][k] = c * apk - s * aqk
      A[q][k] = s * apk + c * aqk
    }
  }
  return A.map((f, i) => f[i]).sort((a, b) => b - a)
}

// ---------- Cálculo ----------
export const derivada = (f, x, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h)
// Descenso por gradiente: devuelve el recorrido completo para graficarlo.
export function descensoGradiente(df, w0 = 0, lr = 0.1, pasos = 40) {
  const ruta = [w0]
  let w = w0
  for (let i = 0; i < pasos; i++) { w -= lr * df(w); ruta.push(w) }
  return ruta
}
