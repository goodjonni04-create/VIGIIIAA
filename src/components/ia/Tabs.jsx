// Pestañas internas del Laboratorio de IA (reutiliza el estilo .seg de la app).
export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="seg mb-3" style={{ flexWrap: 'wrap', maxWidth: '100%' }}>
      {tabs.map((t) => (
        <button key={t.id} className={value === t.id ? 'active' : ''} onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  )
}

export function PythonBadge({ children = 'Python · Colab' }) {
  return <span className="pill-tag" style={{ whiteSpace: 'nowrap' }}>🐍 {children}</span>
}
