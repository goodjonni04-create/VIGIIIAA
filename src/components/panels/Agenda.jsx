import { useState } from 'react'
import useLocalStorage from '../../hooks/useLocalStorage.js'
import { IcWrench } from '../Icons.jsx'

// Agrupa los recordatorios por urgencia, para que lo más importante quede
// siempre arriba, en vez de una sola lista larga mezclada.
function agrupar(items) {
  const hoy = new Date()
  const conDias = items.map((it) => ({
    ...it,
    dias: Math.ceil((new Date(it.fecha) - hoy) / 86400000),
  }))
  const vencidos = conDias.filter((it) => it.dias < 0).sort((a, b) => a.dias - b.dias)
  const estaSemana = conDias.filter((it) => it.dias >= 0 && it.dias <= 7).sort((a, b) => a.dias - b.dias)
  const proximos = conDias.filter((it) => it.dias > 7).sort((a, b) => a.dias - b.dias)
  return { vencidos, estaSemana, proximos }
}

function Grupo({ titulo, tono, items, onRemove }) {
  if (items.length === 0) return null
  return (
    <div className="agenda-group">
      <div className="agenda-group-title">
        <span className={'pill-tag ' + tono}>{titulo}</span>
        <span className="feature-note">{items.length} {items.length === 1 ? 'servicio' : 'servicios'}</span>
      </div>
      {items.map((it) => {
        const tagClass = it.dias < 0 ? 'bad' : it.dias <= 7 ? 'warn' : 'ok'
        const tagText = it.dias < 0 ? `Vencido hace ${Math.abs(it.dias)}d` : it.dias === 0 ? 'Hoy' : `En ${it.dias} días`
        return (
          <div className={'list-row tone-row tone-' + tagClass} key={it.fecha + it.tipo + it.nota}>
            <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
              <div className={'icon-circle tone-' + tagClass}><IcWrench /></div>
              <div style={{ minWidth: 0 }}>
                <div className="fw-semibold" style={{ fontSize: 13.5 }}>{it.tipo}</div>
                <div className="feature-note text-truncate">{it.fecha}{it.nota ? ` · ${it.nota}` : ''}</div>
              </div>
            </div>
            <div className="d-flex align-items-center gap-2 flex-shrink-0">
              <span className={'pill-tag ' + tagClass}>{tagText}</span>
              <button className="btn btn-outline-soft btn-sm" onClick={() => onRemove(it)}>Quitar</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Agenda() {
  const [items, setItems] = useLocalStorage('ds_agenda', [])
  const [tipo, setTipo] = useState('Cambio de aceite')
  const [fecha, setFecha] = useState('')
  const [nota, setNota] = useState('')

  const { vencidos, estaSemana, proximos } = agrupar(items)

  const add = () => {
    if (!fecha) { alert('Elige una fecha'); return }
    setItems([...items, { tipo, fecha, nota }])
    setNota('')
  }
  const remove = (target) => {
    setItems(items.filter((it) => it !== target && !(it.fecha === target.fecha && it.tipo === target.tipo && it.nota === target.nota)))
  }

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Agenda de servicios y mantenimiento</h1>
          <div className="eyebrow-sub">Programa revisiones, cambios de aceite o rotación de neumáticos.</div>
        </div>
      </div>

      {/* Resumen rápido: cuánto hay en cada estado, de un vistazo */}
      <div className="row g-3 mb-1">
        <div className="col-4">
          <div className="card-glass text-center py-3">
            <div className="stat-value bad">{vencidos.length}</div>
            <div className="stat-label">Vencidos</div>
          </div>
        </div>
        <div className="col-4">
          <div className="card-glass text-center py-3">
            <div className="stat-value warn">{estaSemana.length}</div>
            <div className="stat-label">Esta semana</div>
          </div>
        </div>
        <div className="col-4">
          <div className="card-glass text-center py-3">
            <div className="stat-value ok">{proximos.length}</div>
            <div className="stat-label">Programados</div>
          </div>
        </div>
      </div>

      <div className="row g-3 mt-1">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Nuevo recordatorio</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Tipo de servicio</label>
                <select className="form-select form-select-sm" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  <option>Cambio de aceite</option>
                  <option>Rotación de neumáticos</option>
                  <option>Revisión técnica</option>
                  <option>Frenos</option>
                  <option>Batería</option>
                  <option>Otro</option>
                </select>
              </div>
              <div>
                <label className="form-label">Fecha</label>
                <input type="date" className="form-control form-control-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
              <div>
                <label className="form-label">Nota (opcional)</label>
                <input type="text" className="form-control form-control-sm" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej. taller de confianza en Surco" />
              </div>
              <button className="btn btn-red btn-sm mt-1" onClick={add}>Agregar recordatorio</button>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Próximos servicios</strong>
            <div className="mt-2">
              {items.length === 0 && <div className="empty-state">Aún no tienes servicios programados.</div>}
              <Grupo titulo="Vencidos" tono="bad" items={vencidos} onRemove={remove} />
              <Grupo titulo="Esta semana" tono="warn" items={estaSemana} onRemove={remove} />
              <Grupo titulo="Más adelante" tono="ok" items={proximos} onRemove={remove} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
