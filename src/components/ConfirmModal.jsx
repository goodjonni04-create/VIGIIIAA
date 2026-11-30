import { IcLogout } from './Icons.jsx'

// Modal propio para confirmar el cierre de sesión, en vez del cuadro feo
// que muestra el navegador con window.confirm().
export default function ConfirmModal({
  title = '¿Cerrar sesión?',
  message = 'Vas a salir de tu cuenta en este dispositivo.',
  confirmText = 'Cerrar sesión',
  cancelText = 'Cancelar',
  onConfirm,
  onCancel,
}) {
  return (
    <div className="confirm-overlay" onClick={onCancel}>
      <div className="confirm-card" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-icon"><IcLogout /></div>
        <h2 className="confirm-title">{title}</h2>
        <p className="confirm-message">{message}</p>
        <div className="confirm-actions">
          <button className="btn btn-outline-soft" onClick={onCancel}>{cancelText}</button>
          <button className="btn btn-red" onClick={onConfirm}>{confirmText}</button>
        </div>
      </div>
    </div>
  )
}
