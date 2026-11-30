import { useState } from 'react'
import useLocalStorage from '../../hooks/useLocalStorage.js'
import { VEHICLE_CATEGORIES } from '../../lib/vehicleMatch.js'

// Cada cliente empieza con su lista vacía (los datos son por cuenta).
const SEED = []

export default function Vehiculos() {
  const [vehiculos, setVehiculos] = useLocalStorage('ds_vehiculos', SEED)
  const [showForm, setShowForm] = useState(false)
  const [nombre, setNombre] = useState('')
  const [placa, setPlaca] = useState('')
  const [categoria, setCategoria] = useState(VEHICLE_CATEGORIES[0])

  const add = () => {
    if (!nombre.trim()) { alert('Indica el nombre del vehículo'); return }
    setVehiculos([...vehiculos, { nombre, placa: placa.trim().toUpperCase(), categoria, foto: null, fecha: new Date().toLocaleDateString('es-PE') }])
    setNombre(''); setPlaca(''); setShowForm(false)
  }
  const remove = (idx) => setVehiculos(vehiculos.filter((_, i) => i !== idx))

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Mis vehículos</h1>
          <div className="eyebrow-sub">Vehículos registrados en tu cuenta. También puedes agregarlos desde el Escáner de vehículos.</div>
        </div>
      </div>
      <div className="row g-3">
        {vehiculos.map((v, i) => (
          <div className="col-md-6 col-lg-4" key={i}>
            <div className="card-glass">
              {v.foto && <img src={v.foto} alt="" style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 8, marginBottom: 8 }} />}
              <div className="d-flex justify-content-between">
                <strong>{v.nombre}</strong>
                <span className="pill-tag ok">{v.categoria || 'Activo'}</span>
              </div>
              <div className="feature-note mt-1">{v.placa ? `Placa ${v.placa}` : 'Sin placa registrada'}{v.color ? ` · ${v.color}` : ''}</div>
              <button className="btn btn-outline-soft btn-sm mt-2" onClick={() => remove(i)}>Quitar</button>
            </div>
          </div>
        ))}

        <div className="col-md-6 col-lg-4">
          <div className="card-glass">
            {!showForm ? (
              <>
                <div className="d-flex justify-content-between" style={{ cursor: 'pointer' }} onClick={() => setShowForm(true)}>
                  <strong>+ Agregar vehículo</strong>
                </div>
                <div className="feature-note mt-1">Registra otro auto a tu cuenta</div>
              </>
            ) : (
              <div className="d-flex flex-column gap-2">
                <div>
                  <label className="form-label">Marca y modelo</label>
                  <input className="form-control form-control-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Honda CR-V 2020" />
                </div>
                <div>
                  <label className="form-label">Placa</label>
                  <input className="form-control form-control-sm" value={placa} onChange={(e) => setPlaca(e.target.value)} placeholder="XYZ-789" />
                </div>
                <div>
                  <label className="form-label">Categoría</label>
                  <select className="form-select form-select-sm" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                    {VEHICLE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="d-flex gap-2 mt-1">
                  <button className="btn btn-red btn-sm" onClick={add}>Guardar</button>
                  <button className="btn btn-outline-soft btn-sm" onClick={() => setShowForm(false)}>Cancelar</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
