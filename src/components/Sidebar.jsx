import { IcLogout, IcLock } from './Icons.jsx'
import Brand from './Brand.jsx'
import { NAV_SECTIONS, vistaBloqueada } from './navConfig.js'

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?'
}

export default function Sidebar({ view, setView, user, onLogout }) {
  const role = user.rol
  return (
    <aside className="sidebar d-none d-md-flex">
      <Brand showSub />
      <div className="user-chip">
        <div className="avatar">{initials(user.nombre)}</div>
        <div style={{ minWidth: 0 }}>
          <div className="name">{user.nombre}</div>
          <div className="role">{role === 'empleado' ? 'Empleado' : 'Cliente'}</div>
        </div>
      </div>
      <div>
        {NAV_SECTIONS[role].map((section) => (
          <div key={section.label}>
            <div className="nav-group-label">{section.label}</div>
            {section.items.map(({ view: v, label, Icon }) => (
              <a
                key={v}
                className={'nav-link-item' + (view === v ? ' active' : '')}
                onClick={() => setView(v)}
              >
                <span className="ic"><Icon /></span> {label}
                {vistaBloqueada(user, v) && <IcLock style={{ width: 13, height: 13, marginLeft: 'auto', opacity: 0.55 }} />}
              </a>
            ))}
          </div>
        ))}
      </div>
      <div style={{ marginTop: 'auto' }}>
        {/* El cambio de tema claro/oscuro ahora vive en "Mi perfil" (sección Apariencia) */}
        <a
          className="nav-link-item"
          style={{ borderTop: '1px solid var(--line)', paddingTop: 14, cursor: 'pointer' }}
          onClick={onLogout}
        >
          <span className="ic"><IcLogout /></span> Cerrar sesión
        </a>
      </div>
    </aside>
  )
}
