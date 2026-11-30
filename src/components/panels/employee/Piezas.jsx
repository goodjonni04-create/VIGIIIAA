import { useState } from 'react'
import useLocalStorage from '../../../hooks/useLocalStorage.js'

const ESTADOS = ['Buen estado', 'Desgaste moderado', 'Desgaste alto']

export default function Piezas() {
  const [piezas, setPiezas] = useLocalStorage('ds_piezas', [])
  const [nombre, setNombre] = useState('')
  const [stock, setStock] = useState('')
  const [estado, setEstado] = useState('Buen estado')

  const add = () => {
    if (!nombre.trim()) { alert('Indica el nombre de la pieza'); return }
    setPiezas([...piezas, { nombre, stock: Number(stock) || 0, estado }])
    setNombre(''); setStock('')
  }
  const remove = (idx) => setPiezas(piezas.filter((_, i) => i !== idx))

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Control de piezas y repuestos</h1>
          <div className="eyebrow-sub">Inventario de partes de la flota, con alertas de desgaste</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Nueva pieza</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Nombre</label>
                <input className="form-control form-control-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Filtro de aceite" />
              </div>
              <div>
                <label className="form-label">Stock disponible</label>
                <input type="number" min="0" className="form-control form-control-sm" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="12" />
              </div>
              <div>
                <label className="form-label">Estado</label>
                <select className="form-select form-select-sm" value={estado} onChange={(e) => setEstado(e.target.value)}>
                  {ESTADOS.map((e) => <option key={e}>{e}</option>)}
                </select>
              </div>
              <button className="btn btn-red btn-sm mt-1" onClick={add}>Agregar al inventario</button>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Inventario</strong>
            <div className="mt-2">
              {piezas.length === 0 && <div className="empty-state">Aún no hay piezas registradas.</div>}
              {piezas.map((p, i) => {
                const tag = p.estado === 'Desgaste alto' ? 'bad' : p.estado === 'Desgaste moderado' ? 'warn' : 'ok'
                return (
                  <div className="list-row" key={i}>
                    <div>
                      <div className="fw-semibold" style={{ fontSize: 13.5 }}>{p.nombre}</div>
                      <div className="feature-note">Stock: {p.stock}</div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className={'pill-tag ' + tag}>{p.estado}</span>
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
