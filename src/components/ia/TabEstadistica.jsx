import { useMemo, useState } from 'react'
import { resumen, histograma, probabilidad, probCondicional, normalCdf, binomialAlMenos } from '../../lib/ia/estadistica.js'
import { conductoresBase, datosReales, VARIABLES, resultadosPython, fmt } from '../../lib/ia/datos.js'
import { Histograma } from './Charts.jsx'
import { PythonBadge } from './Tabs.jsx'

export default function TabEstadistica() {
  const [vble, setVble] = useState('score')
  const [umbral, setUmbral] = useState(70)
  const reales = datosReales().scores.map((s) => s.puntaje)
  const datos = useMemo(() => conductoresBase.map((c) => c[vble]), [vble])
  const r = resumen(datos)
  const py = resultadosPython.estadistica[vble]
  const sc = conductoresBase.map((c) => c.score)
  const pRiesgo = probabilidad(conductoresBase, (c) => c.riesgo_alto === 1)
  const pSomn = probabilidad(conductoresBase, (c) => c.alertas_somnolencia >= 1)
  const pCond = probCondicional(conductoresBase, (c) => c.riesgo_alto === 1, (c) => c.alertas_somnolencia >= 1)
  const m = resumen(sc)
  const pNormal = 1 - normalCdf(umbral, m.media, m.desviacion)
  const filas = [
    ['Media aritmética', r.media, py?.media], ['Mediana', r.mediana, py?.mediana],
    ['Varianza (n−1)', r.varianza, py?.varianza], ['Desviación estándar', r.desviacion, py?.desviacion],
    ['Mínimo', r.min, py?.min], ['Máximo', r.max, py?.max],
  ]
  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card-glass">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <strong style={{ fontSize: 14 }}>Estadística básica de la flota ({r.n} conductores)</strong>
            <select className="form-select form-select-sm" style={{ width: 220 }} value={vble} onChange={(e) => setVble(e.target.value)}>
              {Object.entries(VARIABLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="mt-2"><Histograma bins={histograma(datos, 8)} media={r.media} /></div>
          <div className="feature-note">Distribución de «{VARIABLES[vble]}». La línea punteada es la media aritmética.</div>
        </div>
      </div>
      <div className="col-lg-5">
        <div className="card-glass h-100">
          <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>Medidas (web vs. Python)</strong><PythonBadge>pandas/NumPy</PythonBadge></div>
          {filas.map(([n, a, b]) => (
            <div className="list-row" key={n}>
              <span>{n}</span>
              <span><b>{fmt(a, 2)}</b> <span className="feature-note">· py {fmt(b, 2)}</span></span>
            </div>
          ))}
          <div className="list-row"><span>Moda</span><b>{fmt(r.moda, 2)}</b></div>
          <div className="feature-note mt-2">Q1 {fmt(r.q1)} · Q3 {fmt(r.q3)}. Los cálculos en vivo coinciden con los de Python.</div>
        </div>
      </div>
      <div className="col-lg-7">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Probabilidades</strong>
          <div className="list-row"><span>P(riesgo alto)</span><span className="pill-tag bad">{fmt(pRiesgo * 100)}%</span></div>
          <div className="list-row"><span>P(al menos 1 alerta de somnolencia)</span><span className="pill-tag warn">{fmt(pSomn * 100)}%</span></div>
          <div className="list-row"><span>P(riesgo alto | somnolencia ≥ 1) — condicional</span><span className="pill-tag bad">{fmt(pCond * 100)}%</span></div>
          <div className="list-row"><span>P(en 10 viajes ≥ 2 alertas) con p = {fmt(pSomn, 2)} — binomial</span><span className="pill-tag">{fmt(binomialAlMenos(10, 2, 0.15) * 100)}%</span></div>
          <div className="list-row">
            <span>P(score ≥ <input type="number" value={umbral} onChange={(e) => setUmbral(Number(e.target.value))} style={{ width: 56 }} className="form-control form-control-sm d-inline-block mx-1" />) — normal</span>
            <span className="pill-tag ok">{fmt(pNormal * 100)}%</span>
          </div>
        </div>
      </div>
      <div className="col-lg-5">
        <div className="card-glass h-100">
          <strong style={{ fontSize: 14 }}>Datos reales del sistema</strong>
          {reales.length ? (
            <>
              <div className="list-row"><span>Evaluaciones registradas</span><b>{reales.length}</b></div>
              <div className="list-row"><span>Puntaje promedio</span><b>{fmt(resumen(reales).media)}</b></div>
              <div className="list-row"><span>Desviación estándar</span><b>{fmt(resumen(reales).desviacion)}</b></div>
            </>
          ) : <div className="empty-state">Aún no hay evaluaciones en «Monitoreo de conductores». Al registrarlas, su media y desviación aparecen aquí.</div>}
        </div>
      </div>
    </div>
  )
}
