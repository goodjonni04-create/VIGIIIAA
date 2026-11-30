import { IcLogout, IcLock } from './Icons.jsx'
import Brand from './Brand.jsx'
import { NAV_SECTIONS, vistaBloqueada } from './navConfig.js'

export default function MobileNav({ open, onClose, view, setView, role, user, onLogout }) {
  return (
    <>
      {open && <div className="offcanvas-backdrop show" onClick={onClose}></div>}
      <div
        className={'offcanvas offcanvas-start text-bg-dark' + (open ? ' show' : '')}
        style={{ visibility: open ? 'visible' : 'hidden' }}
      >
        <div className="offcanvas-header">
          <Brand />
          <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
        </div>
        <div className="offcanvas-body">
          {NAV_SECTIONS[role].map((section) => (
            <div key={section.label}>
              <div className="nav-group-label">{section.label}</div>
              {section.items.map(({ view: v, label, Icon }) => (
                <a
                  key={v}
                  className={'nav-link-item' + (view === v ? ' active' : '')}
                  onClick={() => {
                    setView(v)
                    onClose()
                  }}
                >
                  <span className="ic"><Icon /></span> {label}
                  {vistaBloqueada(user, v) && <IcLock style={{ width: 13, height: 13, marginLeft: 'auto', opacity: 0.55 }} />}
                </a>
              ))}
            </div>
          ))}
          <a
            className="nav-link-item"
            style={{ borderTop: '1px solid var(--line)', paddingTop: 14, marginTop: 8, cursor: 'pointer' }}
            onClick={onLogout}
          >
            <span className="ic"><IcLogout /></span> Cerrar sesión
          </a>
        </div>
      </div>
    </>
  )
}
