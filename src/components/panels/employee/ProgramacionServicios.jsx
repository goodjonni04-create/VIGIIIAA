import { useState } from 'react'
import useLocalStorage from '../../../hooks/useLocalStorage.js'

export default function ProgramacionServicios() {
  const [items, setItems] = useLocalStorage('ds_programacion', [])
  const [taller, setTaller] = useState('')
  const [tipo, setTipo] = useState('Mantenimiento preventivo')
  const [fecha, setFecha] = useState('')
  const [nota, setNota] = useState('')

  const add = () => {
    if (!taller.trim() || !fecha) { alert('Indica el taller y la fecha'); return }
    setItems([...items, { taller, tipo, fecha, nota }])
    setTaller(''); setFecha(''); setNota('')
  }
  const remove = (idx) => setItems(items.filter((_, i) => i !== idx))

  const sorted = [...items].sort((a, b) => new Date(a.fecha || 0) - new Date(b.fecha || 0))

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Programación de servicios</h1>
          <div className="eyebrow-sub">Asignación de talleres, mantenimientos preventivos y cambio de sensores</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Nueva orden</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Taller asignado</label>
                <input className="form-control form-control-sm" value={taller} onChange={(e) => setTaller(e.target.value)} placeholder="Taller Norte" />
              </div>
              <div>
                <label className="form-label">Tipo de servicio</label>
                <select className="form-select form-select-sm" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  <option>Mantenimiento preventivo</option>
                  <option>Cambio de sensores de visión</option>
                  <option>Reparación correctiva</option>
                  <option>Calibración de cámaras</option>
                </select>
              </div>
              <div>
                <label className="form-label">Fecha</label>
                <input type="date" className="form-control form-control-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
              <div>
                <label className="form-label">Nota</label>
                <input className="form-control form-control-sm" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Detalle de la orden" />
              </div>
              <button className="btn btn-red btn-sm mt-1" onClick={add}>Programar servicio</button>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Agenda técnica</strong>
            <div className="mt-2">
              {sorted.length === 0 && <div className="empty-state">Sin servicios programados.</div>}
              {sorted.map((it, i) => (
                <div className="list-row" key={i}>
                  <div>
                    <div className="fw-semibold" style={{ fontSize: 13.5 }}>{it.tipo}</div>
                    <div className="feature-note">{it.taller}{it.fecha ? ` · ${it.fecha}` : ' · sin fecha'}{it.nota ? ` · ${it.nota}` : ''}</div>
                  </div>
                  <button className="btn btn-outline-soft btn-sm" onClick={() => remove(i)}>Quitar</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
