// Acceso a la cámara compartido por todos los paneles.
//
// Por qué existe: en Windows la cámara es de uso EXCLUSIVO. Si un panel la abre
// y no la suelta (por ejemplo al fallar a medio camino o al cambiar de sección),
// el resto de paneles fallan con "no se pudo acceder a la cámara". Aquí se centraliza:
//  - se prueban varias configuraciones (de la ideal a la más simple),
//  - se devuelve un mensaje claro según la causa real,
//  - hay un solo lugar para soltar la cámara.

export function stopStream(stream) {
  try { stream?.getTracks().forEach((t) => t.stop()) } catch { /* ya detenida */ }
}

/** Mensaje en español según el error real que devolvió el navegador. */
export function describeCameraError(e) {
  const name = e?.name || ''
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'Este navegador o conexión no permite usar la cámara (se necesita https o localhost).'
  }
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Permiso de cámara denegado. Pulsa el candado junto a la dirección, permite la cámara y vuelve a intentarlo (en Windows revisa también Configuración → Privacidad → Cámara).'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No se encontró ninguna cámara conectada.'
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'La cámara está siendo usada por otra pestaña o programa (Zoom, Teams, otra ventana de VIGÍA…). Ciérralo y vuelve a intentarlo.'
  }
  return `No se pudo acceder a la cámara${e?.message ? ` (${String(e.message).slice(0, 80)})` : ''}.`
}

/**
 * Abre la cámara probando varias configuraciones. `preferred` es la ideal
 * (p. ej. cámara trasera); si falla se prueba una simple y al final `video: true`.
 * Lanza el último error si ninguna funciona.
 */
export async function openCamera(preferred = {}) {
  if (!navigator.mediaDevices?.getUserMedia) {
    const err = new Error('getUserMedia no disponible')
    err.name = 'NotSupportedError'
    throw err
  }
  const attempts = [{ video: preferred }, { video: true }]
  let lastError
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia({ ...constraints, audio: false })
    } catch (e) {
      lastError = e
      // Permiso denegado o cámara ocupada: reintentar con otra configuración no ayuda.
      if (e?.name === 'NotAllowedError' || e?.name === 'NotReadableError' || e?.name === 'SecurityError') break
    }
  }
  throw lastError
}
