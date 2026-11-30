import { IcLock } from '../Icons.jsx'

// Se muestra en lugar de cualquier servicio mientras el cliente no haya verificado su DNI.
export default function DniRequerido({ onNavigate }) {
  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Verifica tu identidad para continuar</h1>
          <div className="eyebrow-sub">Por seguridad, los servicios de VIGÍA se habilitan una vez que confirmamos que eres tú.</div>
        </div>
      </div>
      <div className="card-glass text-center" style={{ maxWidth: 520, margin: '24px auto', padding: '36px 24px' }}>
        <IcLock className="ic-svg" style={{ width: 40, height: 40, opacity: 0.8 }} />
        <div className="mt-3" style={{ fontWeight: 600, fontSize: 16 }}>Servicio bloqueado</div>
        <div className="feature-note mt-2">
          Sube una foto de tu DNI y confirma tu rostro con la cámara. Solo toma un minuto y se hace una única vez.
        </div>
        <button className="btn btn-red mt-4" onClick={() => onNavigate('face')}>Verificar mi identidad (DNI)</button>
      </div>
    </section>
  )
}
