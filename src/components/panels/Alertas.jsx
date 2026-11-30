const OPTIONS = [
  { label: 'Notificaciones push', defaultChecked: true },
  { label: 'Alertas por correo', defaultChecked: true },
  { label: 'Verificación biométrica para cambios sensibles', defaultChecked: false },
  { label: 'Alertas de geocercas', defaultChecked: true },
  { label: 'Modo valet activado', defaultChecked: false },
]

export default function Alertas() {
  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Preferencias de alerta</h1>
          <div className="eyebrow-sub">Elige cómo y cuándo quieres que te avisemos.</div>
        </div>
      </div>
      <div className="card-glass" style={{ maxWidth: 480 }}>
        {OPTIONS.map(({ label, defaultChecked }) => (
          <div className="list-row" key={label}>
            <span>{label}</span>
            <div className="form-check form-switch">
              <input className="form-check-input" type="checkbox" defaultChecked={defaultChecked} />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
