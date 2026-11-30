import { useState } from 'react'
import { entrenar, predecir, ENTRADAS, ARQUITECTURA } from '../../lib/ia/redNeuronal.js'
import { conductoresBase, VARIABLES, resultadosPython, fmt } from '../../lib/ia/datos.js'
import { Plot, Leyenda } from './Charts.jsx'
import { PythonBadge } from './Tabs.jsx'

// El modelo entrenado se conserva mientras la app esté abierta (no se reentrena al cambiar de pestaña).
let CACHE = null

export default function TabRed() {
  const [est, setEst] = useState(CACHE ? 'listo' : 'inactivo')
  const [hist, setHist] = useState(CACHE?.historial || [])
  const [res, setRes] = useState(CACHE)
  const [err, setErr] = useState('')
  const [fila, setFila] = useState({ km_mes: 1800, frenados_bruscos: 10, excesos_velocidad: 4, alertas_somnolencia: 1, alertas_distraccion: 3, horas_conduccion: 48 })

  const entrenarAhora = async () => {
    setEst('entrenando'); setErr(''); setHist([])
    try {
      const parcial = []
      const r = await entrenar(conductoresBase, { epocas: 120, onEpoca: (h) => { parcial.push(h); setHist([...parcial]) } })
      CACHE = r
      setRes(r); setHist(r.historial); setEst('listo')
    } catch (e) { setErr(String(e?.message || e)); setEst('inactivo') }
  }

  const p = res ? predecir(res, fila) : null
  const nivel = p == null ? null : p >= 0.66 ? ['bad', 'Riesgo alto'] : p >= 0.33 ? ['warn', 'Riesgo medio'] : ['ok', 'Riesgo bajo']
  const py = resultadosPython.red_neuronal

  return (
    <div className="row g-3">
      <div className="col-lg-7 d-flex flex-column gap-3">
        <div className="card-glass">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div><strong style={{ fontSize: 14 }}>Red neuronal de riesgo VIGÍA</strong><div className="feature-note">{ARQUITECTURA} · TensorFlow.js (estilo Keras), entrenada en tu navegador</div></div>
            <button className="btn btn-red btn-sm" disabled={est === 'entrenando'} onClick={entrenarAhora}>{est === 'entrenando' ? 'Entrenando…' : res ? 'Reentrenar' : 'Entrenar red'}</button>
          </div>
          {err && <div className="pill-tag bad mt-2">{err}</div>}
          {hist.length > 1 ? (
            <div className="mt-2">
              <Plot height={230} xLabel="época" yLabel="pérdida (loss)"
                series={[
                  { color: 'var(--red)', linea: true, sinPuntos: true, puntos: hist.map((h) => [h.epoca, h.loss]) },
                  { color: 'var(--amber)', linea: true, sinPuntos: true, puntos: hist.map((h) => [h.epoca, h.val_loss]) },
                ]} />
              <Leyenda items={[{ nombre: 'entrenamiento', color: 'var(--red)' }, { nombre: 'validación', color: 'var(--amber)' }]} />
            </div>
          ) : <div className="empty-state">Pulsa «Entrenar red»: aprende con los {conductoresBase.length} conductores de la flota (75 % entrena, 25 % prueba).</div>}
        </div>
        {res && (
          <div className="row g-3">
            <div className="col-4"><div className="card-glass"><div className="stat-label">Precisión (prueba)</div><div className="stat-value ok">{fmt(res.accuracy * 100, 0)}%</div></div></div>
            <div className="col-4"><div className="card-glass"><div className="stat-label">Pérdida final</div><div className="stat-value">{fmt(res.loss, 3)}</div></div></div>
            <div className="col-4"><div className="card-glass"><div className="stat-label">Parámetros</div><div className="stat-value">{res.parametros}</div></div></div>
          </div>
        )}
        {py && (
          <div className="card-glass">
            <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>Misma red en Python</strong><PythonBadge>{py.framework}</PythonBadge></div>
            <div className="list-row"><span>Arquitectura</span><b>{py.arquitectura}</b></div>
            <div className="list-row"><span>Precisión en prueba / entrenamiento</span><b>{fmt(py.accuracy_test * 100, 0)}% / {fmt(py.accuracy_train * 100, 0)}%</b></div>
            <div className="feature-note">Dataset pequeño (80 conductores): la diferencia entre entrenamiento y prueba indica sobreajuste leve; con más datos reales mejoraría.</div>
          </div>
        )}
      </div>
      <div className="col-lg-5">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Probar con un conductor</strong>
          <div className="d-flex flex-column gap-2 mt-2">
            {ENTRADAS.map((c) => (
              <div key={c}>
                <label className="form-label mb-0">{VARIABLES[c]}: <b>{fila[c]}</b></label>
                <input type="range" className="form-range" min="0" max={c === 'km_mes' ? 3200 : c === 'horas_conduccion' ? 80 : 25} step={c === 'km_mes' ? 50 : 1} value={fila[c]} onChange={(e) => setFila({ ...fila, [c]: Number(e.target.value) })} />
              </div>
            ))}
          </div>
          {res ? (
            <div className="text-center mt-2">
              <div className="stat-label">Probabilidad de riesgo alto</div>
              <div className={'stat-value ' + nivel[0]}>{fmt(p * 100, 0)}%</div>
              <span className={'pill-tag ' + nivel[0]}>{nivel[1]}</span>
            </div>
          ) : <div className="feature-note mt-2">Entrena la red para ver la predicción.</div>}
        </div>
      </div>
    </div>
  )
}
