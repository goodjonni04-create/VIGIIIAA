import { IcMenu } from './Icons.jsx'
import { BOTTOM_NAV_ITEMS, vistaBloqueada } from './navConfig.js'

export default function BottomNav({ view, setView, onOpenMore, role, user }) {
  return (
    <div className="bottom-nav">
      {BOTTOM_NAV_ITEMS[role].map(({ view: v, label, Icon }) => (
        <button
          key={v}
          className={'bn-item' + (view === v ? ' active' : '') + (vistaBloqueada(user, v) ? ' opacity-50' : '')}
          onClick={() => setView(v)}
        >
          <Icon />
          {label}
        </button>
      ))}
      <button className="bn-item" onClick={onOpenMore}>
        <IcMenu />
        Más
      </button>
    </div>
  )
}
