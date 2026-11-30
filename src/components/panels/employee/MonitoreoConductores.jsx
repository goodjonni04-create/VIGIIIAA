import { useState } from 'react'
import useLocalStorage from '../../../hooks/useLocalStorage.js'
import { getUsers, readUserData } from '../../../lib/auth.js'

export default function MonitoreoConductores() {
  const [scores, setScores] = useLocalStorage('ds_driver_scores', [])
  const [faceLog] = useLocalStorage('ds_face_log', [])
  // Los checklists son de cada cliente: se suman los de todas las cuentas.
  const checklistHistory = getUsers().filter((u) => u.rol === 'cliente').flatMap((u) => readUserData(u.id, 'ds_checklist_history'))
  const [conductor, setConductor] = useState('')
  const [puntaje, setPuntaje] = useState('')
  const [nota, setNota] = useState('')

  const add = () => {
    if (!conductor.trim() || !puntaje) { alert('Indica el conductor y el puntaje'); return }
    setScores([...scores, { conductor, puntaje: Number(puntaje), nota, fecha: new Date().toLocaleDateString('es-PE') }])
    setConductor(''); setPuntaje(''); setNota('')
  }

  const denials = faceLog.filter((f) => !f.ok).length

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Monitoreo de conductores</h1>
          <div className="eyebrow-sub">Score de conducción, accesos denegados y sesiones de checklist registradas en este dispositivo</div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-4"><div className="card-glass"><div className="stat-label">Accesos denegados por biometría</div><div className="stat-value bad">{denials}</div></div></div>
        <div className="col-6 col-md-4"><div className="card-glass"><div className="stat-label">Sesiones de checklist</div><div className="stat-value">{checklistHistory.length}</div></div></div>
        <div className="col-6 col-md-4"><div className="card-glass"><div className="stat-label">Conductores evaluados</div><div className="stat-value">{scores.length}</div></div></div>
      </div>

      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Registrar evaluación</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Conductor</label>
                <input className="form-control form-control-sm" value={conductor} onChange={(e) => setConductor(e.target.value)} placeholder="Nombre del conductor" />
              </div>
              <div>
                <label className="form-label">Puntaje (0-100)</label>
                <input type="number" min="0" max="100" className="form-control form-control-sm" value={puntaje} onChange={(e) => setPuntaje(e.target.value)} />
              </div>
              <div>
                <label className="form-label">Nota</label>
                <input className="form-control form-control-sm" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Frenados bruscos, exceso de velocidad…" />
              </div>
              <button className="btn btn-red btn-sm mt-1" onClick={add}>Guardar evaluación</button>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Historial de score</strong>
            <div className="mt-2" style={{ maxHeight: 360, overflowY: 'auto' }}>
              {scores.length === 0 && <div className="empty-state">Sin evaluaciones registradas.</div>}
              {scores.slice().reverse().map((s, i) => {
                const tag = s.puntaje >= 80 ? 'ok' : s.puntaje >= 50 ? 'warn' : 'bad'
                return (
                  <div className="list-row" key={i}>
                    <div>
                      <div className="fw-semibold" style={{ fontSize: 13.5 }}>{s.conductor}</div>
                      <div className="feature-note">{s.fecha}{s.nota ? ` · ${s.nota}` : ''}</div>
                    </div>
                    <span className={'pill-tag ' + tag}>{s.puntaje}/100</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
