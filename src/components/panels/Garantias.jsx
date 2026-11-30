import { useState } from 'react'
import useLocalStorage from '../../hooks/useLocalStorage.js'

export default function Garantias() {
  const [items, setItems] = useLocalStorage('ds_garantias', [])
  const [desc, setDesc] = useState('')
  const [fecha, setFecha] = useState('')
  const [vence, setVence] = useState('')

  const add = () => {
    if (!desc || !fecha) { alert('Completa descripción y fecha'); return }
    setItems([...items, { desc, fecha, vence }])
    setDesc('')
    setVence('')
  }
  const remove = (i) => setItems(items.filter((_, idx) => idx !== i))

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Garantías y comprobantes</h1>
          <div className="eyebrow-sub">Guarda tus facturas y garantías activas en un solo lugar.</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Agregar comprobante</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Descripción</label>
                <input type="text" className="form-control form-control-sm" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ej. Cambio de batería" />
              </div>
              <div>
                <label className="form-label">Fecha</label>
                <input type="date" className="form-control form-control-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
              <div>
                <label className="form-label">Vence garantía (opcional)</label>
                <input type="date" className="form-control form-control-sm" value={vence} onChange={(e) => setVence(e.target.value)} />
              </div>
              <button className="btn btn-red btn-sm mt-1" onClick={add}>Guardar</button>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Tus comprobantes</strong>
            <div className="mt-2">
              {items.length === 0 && <div className="empty-state">Sin comprobantes guardados.</div>}
              {items.map((it, i) => (
                <div className="list-row" key={i}>
                  <div>
                    <div className="fw-semibold" style={{ fontSize: 13.5 }}>{it.desc}</div>
                    <div className="feature-note">{it.fecha}{it.vence ? ` · garantía hasta ${it.vence}` : ''}</div>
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
