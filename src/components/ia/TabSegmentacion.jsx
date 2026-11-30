import { useMemo, useState } from 'react'
import { kmeans, codo } from '../../lib/ia/kmeans.js'
import { media } from '../../lib/ia/estadistica.js'
import { conductoresBase, SEGMENTOS, COLOR_SEG, VARIABLES, resultadosPython, fmt } from '../../lib/ia/datos.js'
import { Plot, Leyenda, Barras } from './Charts.jsx'
import { PythonBadge } from './Tabs.jsx'

const COLS = ['km_mes', 'frenados_bruscos', 'excesos_velocidad', 'alertas_somnolencia', 'alertas_distraccion']

// Ordena los clusters de menor a mayor riesgo (según score medio) y les pone nombre.
export function segmentarFlota(k = 3) {
  const res = kmeans(conductoresBase.map((c) => COLS.map((v) => c[v])), k)
  const scoreMedio = Array.from({ length: k }, (_, j) => media(conductoresBase.filter((_, i) => res.etiquetas[i] === j).map((c) => c.score)))
  const orden = scoreMedio.map((s, j) => [s, j]).sort((a, b) => b[0] - a[0]).map((p) => p[1])
  const nombre = (j) => (k === 3 ? SEGMENTOS[orden.indexOf(j)] : `Grupo ${orden.indexOf(j) + 1}`)
  const filas = conductoresBase.map((c, i) => ({ ...c, segmento: nombre(res.etiquetas[i]) }))
  return { ...res, filas, nombre }
}

export default function TabSegmentacion() {
  const [k, setK] = useState(3)
  const [vx, setVx] = useState('frenados_bruscos')
  const [vy, setVy] = useState('km_mes')
  const seg = useMemo(() => segmentarFlota(k), [k])
  const codoK = useMemo(() => codo(conductoresBase.map((c) => COLS.map((v) => c[v])), 7), [])
  const grupos = [...new Set(seg.filas.map((f) => f.segmento))].sort()
  const color = (s) => COLOR_SEG[s] || ['var(--green)', 'var(--amber)', 'var(--red)', 'var(--text-dim)', 'var(--text)'][grupos.indexOf(s) % 5]
  const resumenSeg = grupos.map((g) => {
    const f = seg.filas.filter((r) => r.segmento === g)
    return { g, n: f.length, score: media(f.map((r) => r.score)), km: media(f.map((r) => r.km_mes)), fren: media(f.map((r) => r.frenados_bruscos)), somn: media(f.map((r) => r.alertas_somnolencia)) }
  })
  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card-glass">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <strong style={{ fontSize: 14 }}>Segmentación K-means (no supervisada)</strong>
            <div className="d-flex gap-2 align-items-center">
              <span className="feature-note">k =</span>
              <select className="form-select form-select-sm" style={{ width: 70 }} value={k} onChange={(e) => setK(Number(e.target.value))}>{[2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select>
              <select className="form-select form-select-sm" value={vx} onChange={(e) => setVx(e.target.value)}>{COLS.map((c) => <option key={c} value={c}>X: {VARIABLES[c]}</option>)}</select>
              <select className="form-select form-select-sm" value={vy} onChange={(e) => setVy(e.target.value)}>{COLS.map((c) => <option key={c} value={c}>Y: {VARIABLES[c]}</option>)}</select>
            </div>
          </div>
          <Plot xLabel={VARIABLES[vx]} yLabel={VARIABLES[vy]}
            series={grupos.map((g) => ({ color: color(g), puntos: seg.filas.filter((f) => f.segmento === g).map((f) => [f[vx], f[vy]]) }))}
            marcas={seg.centroides.map((c) => ({ x: c[COLS.indexOf(vx)], y: c[COLS.indexOf(vy)], color: 'var(--text)' }))} />
          <Leyenda items={[...grupos.map((g) => ({ nombre: g, color: color(g) })), { nombre: 'Centroide', color: 'var(--text)' }]} />
          <div className="feature-note mt-1">No se le dijo a la IA qué conductor es «seguro» o «crítico»: agrupó solo por similitud de {COLS.length} indicadores estandarizados.</div>
        </div>
      </div>
      <div className="col-lg-5 d-flex flex-column gap-3">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Perfil de cada segmento</strong>
          {resumenSeg.map((s) => (
            <div className="list-row tone-row" key={s.g} style={{ borderLeftColor: color(s.g), marginTop: 8 }}>
              <div><div className="fw-semibold">{s.g} <span className="feature-note">· {s.n} conductores</span></div>
                <div className="feature-note">score {fmt(s.score)} · {fmt(s.km, 0)} km · {fmt(s.fren)} frenados · {fmt(s.somn, 2)} somnolencia</div></div>
            </div>
          ))}
        </div>
        <div className="card-glass">
          <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>Método del codo</strong><PythonBadge>scikit-learn</PythonBadge></div>
          <Barras items={codoK.map((v, i) => ({ label: `k = ${i + 1}`, valor: v, nota: fmt(v, 0), color: i + 1 === 3 ? 'var(--green)' : 'var(--red)' }))} />
          <div className="feature-note mt-2">Python (k=3): {Object.entries(resultadosPython.segmentacion.segmentos).map(([s, d]) => `${s} ${d.n}`).join(' · ')}</div>
        </div>
      </div>
    </div>
  )
}
