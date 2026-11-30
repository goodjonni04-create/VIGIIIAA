import { useMemo, useState } from 'react'
import { dot, norma, anguloGrados, matmul, transpuesta, inversaYDet, correlacion, covarianza, autovaloresSimetrica, derivada, descensoGradiente } from '../../lib/ia/numpy.js'
import { conductoresBase, resultadosPython, fmt } from '../../lib/ia/datos.js'
import { MatrizCalor, MatrizNumeros, Plot } from './Charts.jsx'
import { PythonBadge } from './Tabs.jsx'

const ETQ = ['km_mes', 'frenados', 'excesos', 'somnolencia', 'distraccion', 'score']
const KEYS = ['km_mes', 'frenados_bruscos', 'excesos_velocidad', 'alertas_somnolencia', 'alertas_distraccion', 'score']

export default function TabNumpy() {
  const [a, setA] = useState([3, 4, 12])
  const [b, setB] = useState([1, 2, 2])
  const [A, setA2] = useState([[2, 1], [1, 3]])
  const X = useMemo(() => conductoresBase.map((c) => KEYS.map((k) => c[k])), [])
  const corr = useMemo(() => correlacion(X), [X])
  const auto = useMemo(() => autovaloresSimetrica(correlacion(X)), [X])
  const py = resultadosPython.numpy
  const { inversa, det } = inversaYDet(A)
  const ruta = descensoGradiente((w) => 2 * (w - 3), 0, 0.1, 30)
  const setCelda = (i, j, v) => setA2(A.map((f, r) => f.map((x, c) => (r === i && c === j ? v : x))))

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Vectores</strong>
          <div className="d-flex gap-3 flex-wrap mt-2">
            {[['a', a, setA], ['b', b, setB]].map(([n, v, set]) => (
              <div key={n}><div className="feature-note">vector {n}</div>
                {v.map((x, i) => <input key={i} type="number" className="form-control form-control-sm d-inline-block me-1" style={{ width: 62 }} value={x} onChange={(e) => set(v.map((y, j) => (j === i ? Number(e.target.value) : y)))} />)}
              </div>
            ))}
          </div>
          <div className="list-row"><span>Producto punto a·b</span><b>{fmt(dot(a, b), 2)}</b></div>
          <div className="list-row"><span>Norma ‖a‖</span><b>{fmt(norma(a), 3)}</b></div>
          <div className="list-row"><span>Ángulo entre a y b</span><b>{fmt(anguloGrados(a, b), 2)}°</b></div>
          <div className="feature-note">NumPy (Python): a·b = {fmt(py.producto_punto, 2)}, ‖a‖ = {fmt(py.norma_a, 3)}, ángulo = {fmt(py.angulo_grados, 2)}° para a = [3,4,12], b = [1,2,2].</div>
        </div>
      </div>
      <div className="col-lg-6">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Matrices (2×2)</strong>
          <div className="mt-2">
            {A.map((f, i) => <div key={i}>{f.map((x, j) => <input key={j} type="number" className="form-control form-control-sm d-inline-block me-1 mb-1" style={{ width: 62 }} value={x} onChange={(e) => setCelda(i, j, Number(e.target.value))} />)}</div>)}
          </div>
          <div className="d-flex gap-3 flex-wrap align-items-center mt-1">
            <div><div className="feature-note">Aᵀ</div><MatrizNumeros M={transpuesta(A)} /></div>
            <div><div className="feature-note">A·A</div><MatrizNumeros M={matmul(A, A)} /></div>
            <div><div className="feature-note">A⁻¹</div>{inversa ? <MatrizNumeros M={inversa} /> : <span className="pill-tag bad">singular</span>}</div>
          </div>
          <div className="list-row"><span>Determinante</span><b>{fmt(det, 3)}</b></div>
          <div className="feature-note">La regresión usa esta álgebra: β = (XᵀX)⁻¹Xᵀy (ecuaciones normales).</div>
        </div>
      </div>
      <div className="col-lg-7">
        <div className="card-glass">
          <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>Matriz de correlación de la flota</strong><PythonBadge>np.corrcoef</PythonBadge></div>
          <div className="mt-2"><MatrizCalor etiquetas={ETQ} matriz={corr} /></div>
          <div className="feature-note mt-1">Rojo = relación directa, verde = inversa. Ej.: frenados vs score = {fmt(corr[1][5], 2)} (Python: {fmt(py.correlacion[1][5], 2)}).</div>
        </div>
      </div>
      <div className="col-lg-5 d-flex flex-column gap-3">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Autovalores (álgebra lineal)</strong>
          {auto.map((v, i) => <div className="list-row" key={i}><span>λ{i + 1}</span><span><b>{fmt(v, 3)}</b> <span className="feature-note">· {fmt((v / auto.reduce((s, x) => s + x, 0)) * 100, 0)}% de la varianza</span></span></div>)}
        </div>
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Cálculo: descenso por gradiente</strong>
          <div className="feature-note">f(w) = (w − 3)², f′(w) = 2(w − 3) ≈ {fmt(derivada((w) => (w - 3) ** 2, 1), 2)} en w = 1</div>
          <Plot height={150} xLabel="paso" yLabel="w" series={[{ puntos: ruta.map((w, i) => [i, w]), color: 'var(--green)', linea: true, radio: 2 }]} />
          <div className="feature-note">w converge a {fmt(ruta[ruta.length - 1], 3)} (Python: {fmt(py.descenso_gradiente_w, 3)}).</div>
        </div>
      </div>
    </div>
  )
}
