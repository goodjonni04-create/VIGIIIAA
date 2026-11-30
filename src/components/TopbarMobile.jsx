import { IcMenu } from './Icons.jsx'
import Brand from './Brand.jsx'

export default function TopbarMobile({ onOpenMenu }) {
  return (
    <div className="topbar-mobile">
      <button className="btn btn-outline-soft btn-sm" onClick={onOpenMenu}>
        <IcMenu />
      </button>
      <Brand size={28} />
      {/* Espaciador para mantener la marca centrada (antes iba el botón de tema aquí) */}
      <span style={{ width: 34 }} aria-hidden="true" />
    </div>
  )
}
