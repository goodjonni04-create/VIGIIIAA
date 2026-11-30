import { useMemo, useState } from 'react'
import { regresionLineal, regresionGradiente } from '../../lib/ia/regresion.js'
import { conductoresBase, mensualBase, VARIABLES, resultadosPython, fmt } from '../../lib/ia/datos.js'
import { Plot, Leyenda } from './Charts.jsx'
import { PythonBadge } from './Tabs.jsx'

export default function TabRegresion() {
  const [modo, setModo] = useState('tiempo')
  const [vx, setVx] = useState('frenados_bruscos')
  const [vy, setVy] = useState('score')
  const [mesNuevo, setMesNuevo] = useState(13)
  const [xNuevo, setXNuevo] = useState(10)

  const tiempo = modo === 'tiempo'
  const x = tiempo ? mensualBase.map((m) => m.n_mes) : conductoresBase.map((c) => c[vx])
  const y = tiempo ? mensualBase.map((m) => m.alertas_totales) : conductoresBase.map((c) => c[vy])
  const reg = useMemo(() => regresionLineal(x, y), [modo, vx, vy])
  const gd = useMemo(() => regresionGradiente(x, y, 0.1, 300), [modo, vx, vy])
  const q = tiempo ? mesNuevo : xNuevo
  const pred = reg.predecir(q)
  const x0 = Math.min(...x), x1 = Math.max(q, ...x)
  const py = resultadosPython.regresion

  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card-glass">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <div className="seg">
              <button className={tiempo ? 'active' : ''} onClick={() => setModo('tiempo')}>Alertas por mes</button>
              <button className={!tiempo ? 'active' : ''} onClick={() => setModo('vars')}>Elegir variables</button>
            </div>
            {!tiempo && (
              <div className="d-flex gap-2">
                <select className="form-select form-select-sm" value={vx} onChange={(e) => setVx(e.target.value)}>{Object.entries(VARIABLES).map(([k, v]) => <option key={k} value={k}>X: {v}</option>)}</select>
                <select className="form-select form-select-sm" value={vy} onChange={(e) => setVy(e.target.value)}>{Object.entries(VARIABLES).map(([k, v]) => <option key={k} value={k}>Y: {v}</option>)}</select>
              </div>
            )}
          </div>
          <Plot
            xLabel={tiempo ? 'mes (1 = nov 2025)' : VARIABLES[vx]} yLabel={tiempo ? 'alertas de la flota' : VARIABLES[vy]}
            series={[{ puntos: x.map((v, i) => [v, y[i]]), color: 'var(--red)' }]}
            rectas={[{ x1: x0, y1: reg.predecir(x0), x2: x1, y2: reg.predecir(x1), color: 'var(--text)' }]}
            marcas={[{ x: q, y: pred, texto: fmt(pred, 1), color: 'var(--green)' }]}
          />
          <Leyenda items={[{ nombre: 'Datos reales', color: 'var(--red)' }, { nombre: 'Recta de regresión', color: 'var(--text)' }, { nombre: 'Predicción', color: 'var(--green)' }]} />
        </div>
      </div>
      <div className="col-lg-5 d-flex flex-column gap-3">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Modelo: y = b₀ + b₁·x</strong>
          <div className="mt-2" style={{ fontFamily: 'monospace', fontSize: 14 }}>y = {fmt(reg.b0, 2)} {reg.b1 < 0 ? '−' : '+'} {fmt(Math.abs(reg.b1), 3)}·x</div>
          <div className="list-row"><span>R² (ajuste)</span><span className={'pill-tag ' + (reg.r2 > 0.7 ? 'ok' : reg.r2 > 0.4 ? 'warn' : 'bad')}>{fmt(reg.r2, 3)}</span></div>
          <div className="list-row"><span>Correlación r</span><b>{fmt(reg.r, 3)}</b></div>
          <div className="list-row"><span>Error RMSE</span><b>{fmt(reg.rmse, 2)}</b></div>
          <div className="list-row"><span>Por descenso de gradiente (cálculo)</span><b>b₁ = {fmt(gd.b1, 3)}</b></div>
        </div>
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Predicción</strong>
          <div className="d-flex align-items-center gap-2 mt-2">
            <span className="feature-note">{tiempo ? 'Mes' : VARIABLES[vx]}</span>
            <input type="number" className="form-control form-control-sm" style={{ width: 90 }} value={q} onChange={(e) => (tiempo ? setMesNuevo(Number(e.target.value)) : setXNuevo(Number(e.target.value)))} />
          </div>
          <div className="stat-value ok">{fmt(pred, 1)}</div>
          <div className="feature-note">{tiempo ? 'alertas previstas para ese mes' : `${VARIABLES[vy]} estimado`}. Este valor se muestra como indicador en «Indicadores de la empresa» y en el Score del cliente.</div>
        </div>
        {tiempo && (
          <div className="card-glass">
            <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>Verificación en Python</strong><PythonBadge>NumPy + scikit-learn</PythonBadge></div>
            <div className="list-row"><span>b₀ / b₁ (NumPy)</span><b>{fmt(py.b0, 2)} / {fmt(py.b1, 3)}</b></div>
            <div className="list-row"><span>b₀ / b₁ (scikit-learn)</span><b>{fmt(py.sklearn_b0, 2)} / {fmt(py.sklearn_b1, 3)}</b></div>
            <div className="list-row"><span>Predicción mes 13</span><b>{fmt(py.prediccion_mes_13, 1)}</b></div>
          </div>
        )}
      </div>
    </div>
  )
}
