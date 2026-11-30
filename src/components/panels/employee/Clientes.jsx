import { useEffect, useMemo, useState } from 'react'
import { getUsers, deleteUser, readUserData, listarClientesSupabase } from '../../../lib/auth.js'
import { supabaseConfigurado } from '../../../lib/supabaseClient.js'
import { initials } from '../../Sidebar.jsx'

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('es-PE') : '—')
const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }) : '—')

export default function Clientes() {
  const [tick, setTick] = useState(0)
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState(null)
  const [cloudClientes, setCloudClientes] = useState(null) // null = aún no cargó / no aplica

  // Con Supabase configurado, el padrón real de clientes viene de la nube
  // (no solo los que pasaron por este dispositivo).
  useEffect(() => {
    if (!supabaseConfigurado()) return
    listarClientesSupabase().then(setCloudClientes).catch(() => setCloudClientes([]))
  }, [tick])

  const clientes = useMemo(() => {
    const base = cloudClientes ?? getUsers().filter((u) => u.rol === 'cliente')
    return base.map((u) => ({
      ...u,
      vehiculos: readUserData(u.id, 'ds_vehiculos'),
      agenda: readUserData(u.id, 'ds_agenda'),
      docs: readUserData(u.id, 'ds_docs'),
      checklists: readUserData(u.id, 'ds_checklist_history'),
    }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, cloudClientes])

  const faceLog = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('ds_face_log') || '[]') } catch { return [] }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick])

  const filtered = clientes.filter((c) => {
    const t = q.trim().toLowerCase()
    return !t || [c.nombre, c.email, c.dni, c.telefono].some((v) => (v || '').toLowerCase().includes(t))
  })

  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000
  const activos = clientes.filter((c) => new Date(c.ultimoAcceso).getTime() > weekAgo).length
  const verificados = clientes.filter((c) => c.dniVerificado).length
  const totalVeh = clientes.reduce((s, c) => s + c.vehiculos.length, 0)

  const remove = async (c) => {
    if (!window.confirm(`¿Eliminar la cuenta de ${c.nombre}? Se borrarán también sus vehículos, agenda y documentos.`)) return
    await deleteUser(c.id)
    setOpenId(null)
    setTick((t) => t + 1)
  }

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Clientes registrados</h1>
          <div className="eyebrow-sub">
            {cloudClientes
              ? 'Cuentas reales desde la base de datos. Vehículos, agenda y documentos solo se ven si ese cliente los cargó desde este mismo dispositivo.'
              : 'Cuentas de clientes creadas en este dispositivo y sus datos. Toca una fila para ver el detalle.'}
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Clientes</div><div className="stat-value">{clientes.length}</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Identidad verificada</div><div className="stat-value ok">{verificados}</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Activos (7 días)</div><div className="stat-value">{activos}</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Vehículos registrados</div><div className="stat-value">{totalVeh}</div></div></div>
      </div>

      <div className="card-glass">
        <input className="form-control form-control-sm mb-3" style={{ maxWidth: 360 }} placeholder="Buscar por nombre, correo, DNI o teléfono…" value={q} onChange={(e) => setQ(e.target.value)} />

        {filtered.length === 0 ? (
          <div className="empty-state">{clientes.length === 0 ? 'Aún no hay clientes registrados. Aparecerán aquí cuando creen su cuenta.' : 'Ningún cliente coincide con la búsqueda.'}</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Cliente</th><th>DNI</th><th>Teléfono</th><th>Registro</th><th>Último acceso</th><th>Identidad</th><th>Vehículos</th></tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const open = openId === c.id
                  const mine = faceLog.filter((f) => f.usuarioId === c.id).slice(-5).reverse()
                  return (
                    <FragmentRows key={c.id}>
                      <tr onClick={() => setOpenId(open ? null : c.id)}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <div className="user-chip" style={{ padding: 0, border: 'none', background: 'none', margin: 0 }}><div className="avatar">{initials(c.nombre)}</div></div>
                            <div><div className="fw-semibold">{c.nombre}</div><div className="feature-note">{c.email}</div></div>
                          </div>
                        </td>
                        <td>{c.dni}</td>
                        <td>{c.telefono || '—'}</td>
                        <td>{fmtDate(c.creado)}</td>
                        <td>{fmtDateTime(c.ultimoAcceso)}</td>
                        <td><span className={'pill-tag ' + (c.dniVerificado ? 'ok' : 'warn')}>{c.dniVerificado ? 'Verificada' : 'Pendiente'}</span></td>
                        <td>{c.vehiculos.length}</td>
                      </tr>
                      {open && (
                        <tr className="detail-row">
                          <td colSpan={7}>
                            <div className="row g-3 py-2">
                              <div className="col-md-5">
                                <div className="stat-label mb-1">Actividad</div>
                                <div style={{ fontSize: 13.5 }}>Servicios agendados: <strong>{c.agenda.length}</strong></div>
                                <div style={{ fontSize: 13.5 }}>Documentos guardados: <strong>{c.docs.length}</strong></div>
                                <div style={{ fontSize: 13.5 }}>Checklists de viaje: <strong>{c.checklists.length}</strong></div>
                                {c.dniVerificadoEn && <div style={{ fontSize: 13.5 }}>Última verificación: <strong>{fmtDateTime(c.dniVerificadoEn)}</strong></div>}
                                <button className="btn btn-outline-soft btn-sm mt-3" style={{ color: 'var(--red)' }} onClick={() => remove(c)}>Eliminar cuenta</button>
                              </div>
                              <div className="col-md-7">
                                <div className="stat-label mb-1">Vehículos</div>
                                {c.vehiculos.length === 0 ? <div className="feature-note">Sin vehículos registrados.</div> : c.vehiculos.map((v, i) => (
                                  <div className="list-row" key={i} style={{ padding: '6px 0' }}>
                                    <div style={{ fontSize: 13.5 }}>{v.nombre}{v.placa ? ` · ${v.placa}` : ''}</div>
                                    <span className="pill-tag">{v.categoria}{v.color ? ` · ${v.color}` : ''}</span>
                                  </div>
                                ))}
                                {mine.length > 0 && (
                                  <>
                                    <div className="stat-label mt-3 mb-1">Últimas verificaciones de identidad</div>
                                    {mine.map((f, i) => (
                                      <div className="feature-note" key={i}>{f.fecha} · {f.ok ? 'coincidió' : 'rechazada'} ({f.confianza}%)</div>
                                    ))}
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </FragmentRows>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="feature-note mt-3">Los datos viven en el navegador de este equipo: solo se ven las cuentas creadas aquí.</div>
      </div>
    </section>
  )
}

function FragmentRows({ children }) {
  return <>{children}</>
}
