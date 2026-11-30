// Logo de VIGÍA: una "V" que dibuja el camino en perspectiva y un punto
// central que hace de ojo/sensor. Minimalista, un solo color de acento.
export function BrandMark({ size = 34 }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="VIGÍA">
      <rect width="40" height="40" rx="11" fill="var(--red)" />
      <path d="M10.5 12 L20 30 L29.5 12" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="13.2" r="3" fill="#fff" />
    </svg>
  )
}

export default function Brand({ size = 34, showSub = false }) {
  return (
    <div className="brand">
      <BrandMark size={size} />
      <div>
        <span className="brand-word" style={{ fontSize: size * 0.62 }}>VIGÍA</span>
        {showSub && <span className="brand-sub">Copiloto de conducción</span>}
      </div>
    </div>
  )
}
