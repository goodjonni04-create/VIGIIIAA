// Verificación en dos pasos por correo (solo para CLIENTES, opcional).
//
// IMPORTANTE — cómo funciona esto sin backend y gratis:
// VIGÍA no tiene servidor propio, así que para enviar un correo real usamos
// EmailJS (https://www.emailjs.com), un servicio con plan gratuito (200
// correos/mes, sin tarjeta) que permite mandar emails directo desde el
// navegador. Si NO configuras tus claves en `config.js`, la app sigue
// funcionando: en vez de mandar el correo, muestra el código en pantalla
// dentro de un aviso "modo de prueba", para que puedas probar el flujo
// completo sin necesidad de crear esa cuenta.
//
// Cómo activar el envío real (gratis, 5 minutos), ver README_2FA.md.

import { EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY } from './config.js'

const PENDING_KEY = 'ds_2fa_pending'

function emailjsConfigured() {
  return (
    EMAILJS_SERVICE_ID && EMAILJS_SERVICE_ID !== 'TU_SERVICE_ID' &&
    EMAILJS_TEMPLATE_ID && EMAILJS_TEMPLATE_ID !== 'TU_TEMPLATE_ID' &&
    EMAILJS_PUBLIC_KEY && EMAILJS_PUBLIC_KEY !== 'TU_PUBLIC_KEY'
  )
}

function genCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

// Genera un código, lo guarda (5 minutos de validez) y lo intenta enviar
// por correo real. Devuelve { demo, code, error } — `demo` indica si no
// se pudo/no se configuró el envío real (entonces `code` viene relleno
// para mostrarlo en pantalla; si el envío fue real, `code` viene vacío).
export async function enviarCodigo(email, nombre = '') {
  const code = genCode()
  const payload = { code, email, expira: Date.now() + 5 * 60 * 1000 }
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(payload))

  if (!emailjsConfigured()) {
    return { demo: true, code }
  }

  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id: EMAILJS_PUBLIC_KEY,
        template_params: {
          to_email: email,
          to_name: nombre || 'conductor',
          codigo: code,
        },
      }),
    })
    if (!res.ok) throw new Error('EmailJS respondió ' + res.status)
    return { demo: false, code: '' }
  } catch (e) {
    // Sin internet o falló el envío: no dejamos al usuario trabado, mostramos
    // el código en pantalla igual que en modo de prueba.
    return { demo: true, code, error: e.message }
  }
}

export function verificarCodigo(codigoIngresado) {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY)
    if (!raw) return { ok: false, error: 'El código expiró. Pide uno nuevo.' }
    const { code, expira } = JSON.parse(raw)
    if (Date.now() > expira) return { ok: false, error: 'El código expiró. Pide uno nuevo.' }
    if (String(codigoIngresado).trim() !== code) return { ok: false, error: 'Código incorrecto.' }
    sessionStorage.removeItem(PENDING_KEY)
    return { ok: true }
  } catch {
    return { ok: false, error: 'No se pudo verificar. Intenta de nuevo.' }
  }
}

export function cancelarVerificacion() {
  sessionStorage.removeItem(PENDING_KEY)
}
