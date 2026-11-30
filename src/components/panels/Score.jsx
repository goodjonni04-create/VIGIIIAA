import { IcTrophy } from '../Icons.jsx'
import { regresionLineal } from '../../lib/ia/regresion.js'
import { resumen } from '../../lib/ia/estadistica.js'
import { conductoresBase, fmt } from '../../lib/ia/datos.js'
import { Plot } from '../ia/Charts.jsx'

// Historial de los últimos 6 meses del conductor (el último es el score actual).
const HISTORIAL = [78, 80, 83, 82, 85, 87]

const SCORE = 87
const R = 62
const CIRC = 2 * Math.PI * R

export default function Score() {
  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Score del conductor</h1>
          <div className="eyebrow-sub">Calificación del mes según velocidad, frenados e incidencias.</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass text-center">
            <div className="score-ring-wrap">
              <svg viewBox="0 0 150 150" width="150" height="150">
                <circle className="track" cx="75" cy="75" r={R}></circle>
                <circle
                  className="val"
                  cx="75" cy="75" r={R}
                  strokeDasharray={`${(CIRC * (SCORE / 100)).toFixed(1)} ${CIRC.toFixed(1)}`}
                ></circle>
              </svg>
              <div className="score-num"><b>{SCORE}</b><span className="feature-note">de 100</span></div>
            </div>
            <div className="mt-3">
              <span className="badge-medal"><IcTrophy /> Conductor plata</span>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Detalle del mes</strong>
            <div className="list-row"><span>Velocidad promedio respetada</span><span className="pill-tag ok">94%</span></div>
            <div className="list-row"><span>Frenados bruscos</span><span className="pill-tag warn">6 este mes</span></div>
            <div className="list-row"><span>Incidencias registradas</span><span className="pill-tag ok">0</span></div>
            <div className="list-row"><span>Kilómetros recorridos</span><span className="pill-tag">842 km</span></div>
            <div className="feature-note mt-2">Mejora tu score evitando frenados bruscos y respetando los límites de velocidad.</div>
          </div>
        </div>
      </div>
      <PrediccionScore />
    </section>
  )
}

// Regresión lineal simple sobre el historial del conductor + comparación con la flota (media aritmética).
function PrediccionScore() {
  const meses = HISTORIAL.map((_, i) => i + 1)
  const reg = regresionLineal(meses, HISTORIAL)
  const prox = Math.max(0, Math.min(100, reg.predecir(HISTORIAL.length + 1)))
  const flota = resumen(conductoresBase.map((c) => c.score))
  const dif = HISTORIAL[HISTORIAL.length - 1] - flota.media
  return (
    <div className="row g-3 mt-0">
      <div className="col-lg-7">
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Predicción de tu score (regresión lineal)</strong>
          <Plot height={200} xLabel="mes" yLabel="score"
            series={[{ puntos: meses.map((m, i) => [m, HISTORIAL[i]]), color: 'var(--red)' }]}
            rectas={[{ x1: 1, y1: reg.predecir(1), x2: 7, y2: reg.predecir(7), color: 'var(--text)', dash: '5 4' }]}
            marcas={[{ x: 7, y: prox, texto: fmt(prox, 0) }]} />
        </div>
      </div>
      <div className="col-lg-5">
        <div className="card-glass h-100">
          <div className="stat-label">Score previsto el próximo mes</div>
          <div className="stat-value ok">{fmt(prox, 0)}</div>
          <div className="feature-note">Tendencia: {reg.b1 >= 0 ? '+' : ''}{fmt(reg.b1, 1)} puntos por mes (R² {fmt(reg.r2, 2)}).</div>
          <div className="list-row mt-2"><span>Media de la flota</span><span className="pill-tag">{fmt(flota.media)}</span></div>
          <div className="list-row"><span>Tú frente a la media</span><span className={'pill-tag ' + (dif >= 0 ? 'ok' : 'warn')}>{dif >= 0 ? '+' : ''}{fmt(dif)}</span></div>
        </div>
      </div>
    </div>
  )
}
