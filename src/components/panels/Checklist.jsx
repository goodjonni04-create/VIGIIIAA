import { useState } from 'react'
import useLocalStorage from '../../hooks/useLocalStorage.js'

const CHECKLIST_DEFS = [
  'Luces delanteras y traseras',
  'Nivel de aceite',
  'Presión de aire de las llantas',
  'Frenos responden bien',
  'Nivel de combustible',
  'Espejos y cinturones',
]

export default function Checklist() {
  const [history, setHistory] = useLocalStorage('ds_checklist_history', [])
  const [checked, setChecked] = useState(() => CHECKLIST_DEFS.map(() => false))

  const toggle = (i) => setChecked((prev) => prev.map((v, idx) => (idx === i ? !v : v)))

  const save = () => {
    const completed = checked.filter(Boolean).length
    setHistory([
      ...history,
      {
        date: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
        completed,
        total: CHECKLIST_DEFS.length,
      },
    ])
    setChecked(CHECKLIST_DEFS.map(() => false))
  }

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Checklist de viaje</h1>
          <div className="eyebrow-sub">Auto-chequeo antes de salir: luces, aceite, presión de aire.</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-6">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Antes de salir</strong>
            <div className="mt-2">
              {CHECKLIST_DEFS.map((c, i) => (
                <div className="checklist-item" key={i}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`chk${i}`}
                    checked={checked[i]}
                    onChange={() => toggle(i)}
                  />
                  <label htmlFor={`chk${i}`} style={{ fontSize: 13.5 }}>{c}</label>
                </div>
              ))}
            </div>
            <button className="btn btn-red btn-sm mt-3" onClick={save}>Guardar chequeo en el historial</button>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Historial de chequeos</strong>
            <div className="mt-2" style={{ maxHeight: 320, overflowY: 'auto' }}>
              {history.length === 0 && <div className="empty-state">Sin chequeos guardados aún.</div>}
              {history.slice().reverse().map((it, i) => (
                <div className="list-row" key={i}>
                  <div>
                    <div className="fw-semibold" style={{ fontSize: 13 }}>{it.date}</div>
                    <div className="feature-note">{it.completed}/{it.total} puntos verificados</div>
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
