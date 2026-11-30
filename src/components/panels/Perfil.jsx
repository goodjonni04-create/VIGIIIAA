import { useState } from 'react'
import { updateUser } from '../../lib/auth.js'
import { initials } from '../Sidebar.jsx'
import { IcMoon, IcSun, IcShieldCheck } from '../Icons.jsx'

export default function Perfil({ user, onUserChange, theme, onToggleTheme }) {
  const [nombre, setNombre] = useState(user.nombre)
  const [telefono, setTelefono] = useState(user.telefono || '')
  const [msg, setMsg] = useState('')

  const save = async () => {
    if (!nombre.trim()) { setMsg('El nombre no puede estar vacío.'); return }
    try {
      const updated = await updateUser(user.id, { nombre: nombre.trim(), telefono: telefono.trim() })
      if (updated) onUserChange(updated)
      setMsg('Cambios guardados.')
    } catch (e) {
      setMsg(e.message || 'No se pudo guardar.')
    }
  }

  const toggleDosPasos = async (checked) => {
    const updated = await updateUser(user.id, { dosPasos: checked })
    if (updated) onUserChange(updated)
  }

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Mi perfil</h1>
          <div className="eyebrow-sub">Tu información personal y de acceso.</div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card-glass" style={{ maxWidth: 480 }}>
            <div className="d-flex align-items-center gap-3 mb-3">
              <div className="icon-circle lg" style={{ fontWeight: 700 }}>{initials(user.nombre)}</div>
              <div>
                <div className="fw-semibold">{user.nombre}</div>
                <div className="feature-note">{user.rol === 'empleado' ? 'Empleado' : 'Cliente'} · {user.dniVerificado ? 'Identidad verificada' : 'Identidad sin verificar'}</div>
              </div>
            </div>
            <label className="form-label">Nombre</label>
            <input className="form-control form-control-sm mb-2" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <label className="form-label">Correo</label>
            <input className="form-control form-control-sm mb-2" value={user.email} disabled />
            <label className="form-label">DNI</label>
            <input className="form-control form-control-sm mb-2" value={user.dni} disabled />
            <label className="form-label">Teléfono</label>
            <input className="form-control form-control-sm mb-3" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
            <button className="btn btn-red btn-sm" onClick={save}>Guardar cambios</button>
            {msg && <div className="feature-note mt-2">{msg}</div>}
          </div>
        </div>

        <div className="col-lg-5 d-flex flex-column gap-3">
          {/* Apariencia: aquí vive ahora el cambio de tema claro/oscuro */}
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Apariencia</strong>
            <div className="theme-row mt-2">
              <div className="theme-row-icon">{theme === 'dark' ? <IcMoon /> : <IcSun />}</div>
              <div className="flex-grow-1">
                <div className="fw-semibold" style={{ fontSize: 13.5 }}>Tema {theme === 'dark' ? 'oscuro' : 'claro'}</div>
                <div className="feature-note">Cambia el estilo visual de toda la app.</div>
              </div>
              <button className="theme-switch" data-on={theme === 'light'} onClick={onToggleTheme} aria-label="Cambiar tema">
                <span className="theme-switch-knob" />
              </button>
            </div>
          </div>

          {/* Seguridad: verificación en dos pasos (solo clientes) */}
          {user.rol === 'cliente' && (
            <div className="card-glass">
              <strong style={{ fontSize: 14 }}>Seguridad</strong>
              <label className="check-2fa mt-2">
                <input
                  type="checkbox"
                  checked={!!user.dosPasos}
                  onChange={(e) => toggleDosPasos(e.target.checked)}
                />
                <span className="check-2fa-box"><IcShieldCheck /></span>
                <span>
                  <strong>Verificación en dos pasos</strong>
                  <span className="feature-note d-block">
                    {user.dosPasos
                      ? 'Activada: te pediremos un código enviado a tu correo cada vez que inicies sesión.'
                      : 'Desactivada: al activarla, cada inicio de sesión pedirá un código enviado a tu correo.'}
                  </span>
                </span>
              </label>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
