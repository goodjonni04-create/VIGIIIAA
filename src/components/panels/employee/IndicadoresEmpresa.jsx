import { useMemo } from 'react'
import { resumen, probabilidad, correlacionPearson } from '../../../lib/ia/estadistica.js'
import { regresionLineal } from '../../../lib/ia/regresion.js'
import { correlacion, autovaloresSimetrica } from '../../../lib/ia/numpy.js'
import { conductoresBase, mensualBase, datosReales, resultadosPython, COLOR_SEG, fmt } from '../../../lib/ia/datos.js'
import { segmentarFlota } from '../../ia/TabSegmentacion.jsx'
import { Plot, Barras, MatrizCalor } from '../../ia/Charts.jsx'

const IR = (onNavigate, tab) => () => { localStorage.setItem('ds_ia_tab', tab); onNavigate('ia-laboratorio') }

const CUMPLIMIENTO = [
  ['Regresión lineal simple + predicción como indicador', 'regresion'],
  ['Estadística básica (media, mediana, varianza, desviación, probabilidades)', 'estadistica'],
  ['Librerías Python: NumPy, Pandas, TensorFlow/Keras, Matplotlib/Seaborn', 'numpy'],
  ['OpenCV para visión computacional', 'vision'],
  ['Segmentación de datos (aprendizaje no supervisado)', 'segmentacion'],
  ['Red neuronal personalizada a la empresa', 'red'],
]

export default function IndicadoresEmpresa({ onNavigate }) {
  const sc = conductoresBase.map((c) => c.score)
  const est = resumen(sc)
  const reg = useMemo(() => regresionLineal(mensualBase.map((m) => m.n_mes), mensualBase.map((m) => m.alertas_totales)), [])
  const seg = useMemo(() => segmentarFlota(3), [])
  const corr = useMemo(() => correlacion(conductoresBase.map((c) => [c.km_mes, c.frenados_bruscos, c.excesos_velocidad, c.alertas_somnolencia, c.alertas_distraccion, c.score])), [])
  const auto = autovaloresSimetrica(corr)
  const real = datosReales()
  const pRiesgo = probabilidad(conductoresBase, (c) => c.riesgo_alto === 1)
  const prox = reg.predecir(13)
  const ultimo = mensualBase[mensualBase.length - 1].alertas_totales
  const cuenta = (s) => seg.filas.filter((f) => f.segmento === s).length
  const ETQ = ['km', 'frenad.', 'excesos', 'somn.', 'distr.', 'score']
  const rnn = resultadosPython.red_neuronal
  const scoreReal = real.scores.length ? resumen(real.scores.map((s) => s.puntaje)).media : null

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Indicadores de la empresa</h1>
          <div className="eyebrow-sub">Analítica con IA aplicada a la flota: estadística, regresión, segmentación y álgebra lineal</div>
        </div>
        <button className="btn btn-red btn-sm" onClick={() => onNavigate('ia-laboratorio')}>Abrir Laboratorio de IA</button>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Score medio de flota (media aritmética)</div><div className="stat-value">{fmt(est.media)}</div><div className="feature-note">mediana {fmt(est.mediana)} · {est.n} conductores</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Desviación estándar del score</div><div className="stat-value">{fmt(est.desviacion)}</div><div className="feature-note">varianza {fmt(est.varianza)}</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Probabilidad de riesgo alto</div><div className="stat-value bad">{fmt(pRiesgo * 100, 0)}%</div><div className="feature-note">{conductoresBase.filter((c) => c.riesgo_alto).length} de {est.n} conductores</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Evaluaciones reales registradas</div><div className="stat-value">{real.scores.length}</div><div className="feature-note">{scoreReal != null ? `promedio ${fmt(scoreReal)}` : 'se registran en Monitoreo'}</div></div></div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <div className="card-glass h-100">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <strong style={{ fontSize: 14 }}>Predicción por regresión lineal</strong>
              <a className="feature-note" style={{ cursor: 'pointer' }} onClick={IR(onNavigate, 'regresion')}>ver modelo →</a>
            </div>
            <div className="d-flex align-items-baseline gap-3 flex-wrap">
              <div><div className="stat-label">Alertas previstas el próximo mes</div><div className={'stat-value ' + (prox < ultimo ? 'ok' : 'bad')}>{fmt(prox, 0)}</div></div>
              <span className={'pill-tag ' + (reg.b1 < 0 ? 'ok' : 'bad')}>{reg.b1 < 0 ? '▼' : '▲'} {fmt(Math.abs(reg.b1), 1)} alertas por mes</span>
              <span className="pill-tag">R² {fmt(reg.r2, 2)}</span>
            </div>
            <Plot height={200} xLabel="mes (1 = nov 2025)" yLabel="alertas"
              series={[{ puntos: mensualBase.map((m) => [m.n_mes, m.alertas_totales]), color: 'var(--red)' }]}
              rectas={[{ x1: 1, y1: reg.predecir(1), x2: 13, y2: prox, color: 'var(--text)', dash: '5 4' }]}
              marcas={[{ x: 13, y: prox, texto: fmt(prox, 0) }]} />
          </div>
        </div>
        <div className="col-lg-5 d-flex flex-column gap-3">
          <div className="card-glass">
            <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>Segmentación de la flota (K-means)</strong>
              <a className="feature-note" style={{ cursor: 'pointer' }} onClick={IR(onNavigate, 'segmentacion')}>ver →</a></div>
            <div className="mt-2"><Barras items={['Seguros', 'Atención', 'Críticos'].map((s) => ({ label: s, valor: cuenta(s), nota: `${cuenta(s)} conductores`, color: COLOR_SEG[s] }))} /></div>
          </div>
          <div className="card-glass">
            <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>Red neuronal de riesgo</strong>
              <a className="feature-note" style={{ cursor: 'pointer' }} onClick={IR(onNavigate, 'red')}>entrenar →</a></div>
            <div className="list-row"><span>Precisión (Keras, prueba)</span><span className="pill-tag ok">{rnn ? fmt(rnn.accuracy_test * 100, 0) + '%' : '—'}</span></div>
            <div className="list-row"><span>Parámetros</span><b>{rnn?.parametros ?? '—'}</b></div>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <div className="card-glass">
            <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>NumPy aplicado a la empresa: correlación de indicadores</strong>
              <a className="feature-note" style={{ cursor: 'pointer' }} onClick={IR(onNavigate, 'numpy')}>ver →</a></div>
            <div className="mt-2"><MatrizCalor etiquetas={ETQ} matriz={corr} /></div>
            <div className="feature-note mt-1">Frenados vs. score: r = {fmt(correlacionPearson(conductoresBase.map((c) => c.frenados_bruscos), sc), 2)} · el primer componente explica {fmt((auto[0] / auto.reduce((s, v) => s + v, 0)) * 100, 0)}% de la varianza.</div>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="card-glass h-100">
            <strong style={{ fontSize: 14 }}>Datos reales del sistema</strong>
            <div className="list-row"><span>Clientes registrados</span><b>{real.clientes}</b></div>
            <div className="list-row"><span>Vehículos</span><b>{real.vehiculos}</b></div>
            <div className="list-row"><span>Sesiones de checklist</span><b>{real.checklists}</b></div>
            <div className="list-row"><span>Inspecciones con IA</span><b>{real.inspecciones.length}</b></div>
            <div className="list-row"><span>Accesos biométricos (ok / denegados)</span><b>{real.faceLog.filter((f) => f.ok).length} / {real.faceLog.filter((f) => !f.ok).length}</b></div>
            <div className="feature-note mt-2">La flota de 80 conductores y los 12 meses son un dataset de ejemplo generado con Python (carpeta python/).</div>
          </div>
        </div>
      </div>

      <div className="card-glass">
        <strong style={{ fontSize: 14 }}>Dónde está cada requisito (Semana 12)</strong>
        {CUMPLIMIENTO.map(([t, tab]) => (
          <div className="list-row" key={t}>
            <span>{t}</span>
            <button className="btn btn-sm btn-outline-secondary" onClick={IR(onNavigate, tab)}>Ver</button>
          </div>
        ))}
      </div>
    </section>
  )
}
