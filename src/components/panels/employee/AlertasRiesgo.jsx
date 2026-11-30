import useLocalStorage from '../../../hooks/useLocalStorage.js'

const DEFAULTS = { personas: 2, distancia: 5, autos: 3, sonido: true }

export default function AlertasRiesgo() {
  const [cfg, setCfg] = useLocalStorage('ds_alertas_riesgo', DEFAULTS)

  const set = (key, val) => setCfg({ ...cfg, [key]: val })

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Alertas y nivel de riesgo</h1>
          <div className="eyebrow-sub">Umbrales de proximidad y cantidad de objetos para el cálculo de riesgo en tiempo real</div>
        </div>
      </div>
      <div className="card-glass" style={{ maxWidth: 520 }}>
        <div className="mb-3">
          <label className="form-label">Personas en escena para riesgo alto: <strong>{cfg.personas}</strong></label>
          <input type="range" min="1" max="10" className="form-range" value={cfg.personas} onChange={(e) => set('personas', Number(e.target.value))} />
        </div>
        <div className="mb-3">
          <label className="form-label">Autos en escena para riesgo alto: <strong>{cfg.autos}</strong></label>
          <input type="range" min="1" max="10" className="form-range" value={cfg.autos} onChange={(e) => set('autos', Number(e.target.value))} />
        </div>
        <div className="mb-3">
          <label className="form-label">Distancia mínima de proximidad (m): <strong>{cfg.distancia}</strong></label>
          <input type="range" min="1" max="20" className="form-range" value={cfg.distancia} onChange={(e) => set('distancia', Number(e.target.value))} />
        </div>
        <div className="list-row" style={{ padding: '10px 0' }}>
          <span>Alerta sonora al superar el umbral</span>
          <div className="form-check form-switch">
            <input className="form-check-input" type="checkbox" checked={cfg.sonido} onChange={(e) => set('sonido', e.target.checked)} />
          </div>
        </div>
        <div className="feature-note mt-2">Estos umbrales alimentan el cálculo de "Nivel de riesgo" que ven los clientes en el Panel general.</div>
      </div>
    </section>
  )
}
