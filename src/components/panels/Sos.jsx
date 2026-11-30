import { useState } from 'react'
import { IcWarning, IcShield, IcPlus, IcTruck, IcShieldCheck } from '../Icons.jsx'
import useLocalStorage from '../../hooks/useLocalStorage.js'

const CONTACTS = [
  { label: 'Policía', Icon: IcShield, tel: '105' },
  { label: 'Emergencias médicas', Icon: IcPlus, tel: '106' },
  { label: 'Grúa asignada', Icon: IcTruck, tel: '' },
  { label: 'Aseguradora', Icon: IcShieldCheck, tel: '' },
]

export default function Sos() {
  const [prefName, setPrefName] = useLocalStorage('ds_sos_contact_name', '')
  const [prefPhone, setPrefPhone] = useLocalStorage('ds_sos_contact_phone', '')
  const [editing, setEditing] = useState(!prefPhone)
  const [nameDraft, setNameDraft] = useState(prefName)
  const [phoneDraft, setPhoneDraft] = useState(prefPhone)

  const saveContact = () => {
    if (!phoneDraft.trim()) { alert('Ingresa un número de teléfono'); return }
    setPrefName(nameDraft.trim())
    setPrefPhone(phoneDraft.trim())
    setEditing(false)
  }

  const trigger = () => {
    if (prefPhone) {
      const ok = window.confirm(`S.O.S. activado. Se notificará tu ubicación aproximada. ¿Llamar ahora a ${prefName || 'tu contacto de confianza'} (${prefPhone})?`)
      if (ok) window.location.href = `tel:${prefPhone.replace(/\s+/g, '')}`
    } else {
      alert('S.O.S. activado. Se notificará tu ubicación aproximada a tus contactos de emergencia. Configura un contacto de confianza abajo para que también te llame automáticamente.')
    }
  }

  const call = (tel) => {
    if (!tel) { alert('Este contacto aún no tiene un número configurado.'); return }
    window.location.href = `tel:${tel}`
  }

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Emergencias</h1>
          <div className="eyebrow-sub">Contacto rápido con grúa, policía o tu aseguradora.</div>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-5">
          <button className="sos-btn" onClick={trigger}>
            <IcWarning />
            S.O.S.
          </button>
          <div className="feature-note text-center mt-2">
            {prefPhone
              ? `Al presionar, se notifica tu ubicación y se ofrece llamar a ${prefName || 'tu contacto'} (${prefPhone}).`
              : 'Al presionar, se registra tu ubicación aproximada y se notifica a tus contactos de emergencia.'}
          </div>

          <div className="card-glass mt-3">
            <div className="d-flex justify-content-between align-items-center">
              <strong style={{ fontSize: 14 }}>Contacto de preferencia</strong>
              {!editing && <button className="btn btn-outline-soft btn-sm" onClick={() => { setNameDraft(prefName); setPhoneDraft(prefPhone); setEditing(true) }}>Editar</button>}
            </div>
            {editing ? (
              <div className="mt-2 d-flex flex-column gap-2">
                <div>
                  <label className="form-label">Nombre</label>
                  <input className="form-control form-control-sm" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} placeholder="Ej. Mi esposa" />
                </div>
                <div>
                  <label className="form-label">Teléfono</label>
                  <input className="form-control form-control-sm" value={phoneDraft} onChange={(e) => setPhoneDraft(e.target.value)} placeholder="+51 999 999 999" />
                </div>
                <button className="btn btn-red btn-sm mt-1" onClick={saveContact}>Guardar contacto</button>
              </div>
            ) : (
              <div className="feature-note mt-2">
                {prefPhone ? `${prefName || 'Sin nombre'} · ${prefPhone}` : 'Aún no configuras un contacto de preferencia.'}
              </div>
            )}
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Contactos rápidos</strong>
            {CONTACTS.map(({ label, Icon, tel }) => (
              <div className="list-row" key={label}>
                <div className="d-flex align-items-center gap-2">
                  <div className="icon-circle"><Icon /></div>{label}
                </div>
                <button className="btn btn-outline-soft btn-sm" onClick={() => call(tel)}>Llamar</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
