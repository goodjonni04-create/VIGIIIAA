import { useState } from 'react'
import useLocalStorage from '../../hooks/useLocalStorage.js'

export default function Docs() {
  const [items, setItems] = useLocalStorage('ds_docs', [])
  const [tipo, setTipo] = useState('SOAT')
  const [fecha, setFecha] = useState('')

  const add = () => {
    if (!fecha) { alert('Elige una fecha de vencimiento'); return }
    setItems([...items, { tipo, fecha }])
  }
  const remove = (i) => setItems(items.filter((_, idx) => idx !== i))

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Documentos y vencimientos</h1>
          <div className="eyebrow-sub">Registra tus fechas y te avisamos antes de que venzan.</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Registrar documento</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Documento</label>
                <select className="form-select form-select-sm" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  <option>SOAT</option>
                  <option>Revisión técnica</option>
                  <option>Seguro vehicular</option>
                  <option>Licencia de conducir</option>
                </select>
              </div>
              <div>
                <label className="form-label">Fecha de vencimiento</label>
                <input type="date" className="form-control form-control-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
              <button className="btn btn-red btn-sm mt-1" onClick={add}>Guardar documento</button>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Estado de tus documentos</strong>
            <div className="mt-2">
              {items.length === 0 && <div className="empty-state">No tienes documentos registrados todavía.</div>}
              {items.map((it, i) => {
                const days = Math.ceil((new Date(it.fecha) - new Date()) / 86400000)
                const tagClass = days < 0 ? 'bad' : days <= 15 ? 'warn' : 'ok'
                const tagText = days < 0 ? 'Vencido' : days <= 15 ? `Vence en ${days} días` : 'Vigente'
                return (
                  <div className="list-row" key={i}>
                    <div>
                      <div className="fw-semibold" style={{ fontSize: 13.5 }}>{it.tipo}</div>
                      <div className="feature-note">Vence: {it.fecha}</div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className={'pill-tag ' + tagClass}>{tagText}</span>
                      <button className="btn btn-outline-soft btn-sm" onClick={() => remove(i)}>Quitar</button>
                    </div>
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
