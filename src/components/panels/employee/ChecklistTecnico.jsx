import { useState } from 'react'
import useLocalStorage from '../../../hooks/useLocalStorage.js'

const CHECKLIST_DEFS = [
  'Nivel de carga / combustible',
  'Calibración de cámaras de detección',
  'Estado de sensores (COCO-SSD activo)',
  'Estado de sensores (MobileNet activo)',
  'Limpieza de lentes de cámara',
  'Documentos del vehículo en guantera',
]

export default function ChecklistTecnico() {
  const [history, setHistory] = useLocalStorage('ds_checklist_tecnico', [])
  const [checked, setChecked] = useState(() => CHECKLIST_DEFS.map(() => false))
  const [vehiculo, setVehiculo] = useState('')
  const [tipo, setTipo] = useState('Préstamo')

  const toggle = (i) => setChecked((prev) => prev.map((v, idx) => (idx === i ? !v : v)))

  const save = () => {
    if (!vehiculo.trim()) { alert('Indica la unidad revisada'); return }
    const completed = checked.filter(Boolean).length
    setHistory([
      ...history,
      { vehiculo, tipo, completed, total: CHECKLIST_DEFS.length, fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }) },
    ])
    setChecked(CHECKLIST_DEFS.map(() => false))
    setVehiculo('')
  }

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Checklist técnico avanzado</h1>
          <div className="eyebrow-sub">Protocolo de revisión de préstamo/devolución de unidades</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-6">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Nueva revisión</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Unidad</label>
                <input className="form-control form-control-sm" value={vehiculo} onChange={(e) => setVehiculo(e.target.value)} placeholder="FLT-101" />
              </div>
              <div>
                <label className="form-label">Tipo de movimiento</label>
                <select className="form-select form-select-sm" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  <option>Préstamo</option>
                  <option>Devolución</option>
                </select>
              </div>
              {CHECKLIST_DEFS.map((c, i) => (
                <div className="checklist-item" key={i}>
                  <input className="form-check-input" type="checkbox" id={`tchk${i}`} checked={checked[i]} onChange={() => toggle(i)} />
                  <label htmlFor={`tchk${i}`} style={{ fontSize: 13.5 }}>{c}</label>
                </div>
              ))}
            </div>
            <button className="btn btn-red btn-sm mt-3" onClick={save}>Guardar revisión</button>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Historial de revisiones</strong>
            <div className="mt-2" style={{ maxHeight: 400, overflowY: 'auto' }}>
              {history.length === 0 && <div className="empty-state">Sin revisiones registradas.</div>}
              {history.slice().reverse().map((it, i) => (
                <div className="list-row" key={i}>
                  <div>
                    <div className="fw-semibold" style={{ fontSize: 13 }}>{it.vehiculo} — {it.tipo}</div>
                    <div className="feature-note">{it.fecha} · {it.completed}/{it.total} puntos</div>
                  </div>
                  <span className={'pill-tag ' + (it.completed === it.total ? 'ok' : 'warn')}>
                    {it.completed === it.total ? 'Completo' : 'Parcial'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
