import useLocalStorage from '../../../hooks/useLocalStorage.js'

export default function VerificacionBiometrica() {
  const [log] = useLocalStorage('ds_face_log', [])
  const sorted = [...log].reverse()
  const ok = log.filter((f) => f.ok).length
  const fail = log.length - ok

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Verificación biométrica</h1>
          <div className="eyebrow-sub">Registro de verificaciones de identidad (DNI vs. rostro) realizadas con face-api.js</div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-4"><div className="card-glass"><div className="stat-label">Verificaciones totales</div><div className="stat-value">{log.length}</div></div></div>
        <div className="col-6 col-md-4"><div className="card-glass"><div className="stat-label">Coincidencias</div><div className="stat-value ok">{ok}</div></div></div>
        <div className="col-6 col-md-4"><div className="card-glass"><div className="stat-label">Rechazadas</div><div className="stat-value bad">{fail}</div></div></div>
      </div>

      <div className="card-glass">
        <strong style={{ fontSize: 14 }}>Historial de lecturas</strong>
        <div className="mt-2" style={{ maxHeight: 420, overflowY: 'auto' }}>
          {sorted.length === 0 && <div className="empty-state">Aún no hay verificaciones realizadas en este dispositivo.</div>}
          {sorted.map((f, idx) => (
            <div className="list-row" key={idx}>
              <div>
                <div className="fw-semibold" style={{ fontSize: 13.5 }}>{f.nombre || 'Verificación de identidad'}</div>
                <div className="feature-note">{f.fecha} · {f.metodo || 'DNI vs. rostro'}</div>
              </div>
              <span className={'pill-tag ' + (f.ok ? 'ok' : 'bad')}>{f.confianza}% coincidencia</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
