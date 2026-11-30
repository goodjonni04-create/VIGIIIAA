import useLocalStorage from '../../../hooks/useLocalStorage.js'

export default function PanelOperativo() {
  const [faceLog] = useLocalStorage('ds_face_log', [])
  const [inspecciones] = useLocalStorage('ds_inspecciones', [])
  const [piezas] = useLocalStorage('ds_piezas', [])

  const accesosOk = faceLog.filter((f) => f.ok).length
  const accesosFail = faceLog.filter((f) => !f.ok).length
  const criticas = inspecciones.filter((i) => i.urgencia === 'Crítico').length
  const alertasPiezas = piezas.filter((p) => p.estado === 'Desgaste alto').length

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Panel de control operativo</h1>
          <div className="eyebrow-sub">Métricas globales del sistema en este dispositivo</div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3">
          <div className="card-glass"><div className="stat-label">Alertas activas</div><div className="stat-value warn">{criticas + alertasPiezas}</div></div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card-glass"><div className="stat-label">Accesos biométricos OK</div><div className="stat-value ok">{accesosOk}</div></div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card-glass"><div className="stat-label">Accesos denegados</div><div className="stat-value bad">{accesosFail}</div></div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card-glass"><div className="stat-label">Inspecciones registradas</div><div className="stat-value">{inspecciones.length}</div></div>
        </div>
      </div>

      <div className="card-glass">
        <strong style={{ fontSize: 14 }}>Últimas inspecciones críticas</strong>
        <div className="mt-2">
          {inspecciones.filter((i) => i.urgencia === 'Crítico').length === 0 && (
            <div className="empty-state">No hay inspecciones críticas registradas.</div>
          )}
          {inspecciones.filter((i) => i.urgencia === 'Crítico').slice().reverse().slice(0, 6).map((i, idx) => (
            <div className="list-row" key={idx}>
              <div>
                <div className="fw-semibold" style={{ fontSize: 13.5 }}>{i.vehiculo} — {i.componente}</div>
                <div className="feature-note">{i.fecha} · {i.clase} ({i.confianza}%)</div>
              </div>
              <span className="pill-tag bad">Crítico</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
