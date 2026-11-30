import * as tf from '@tensorflow/tfjs'

// Los modelos (MobileNet, face-api) fallan en silencio si nunca se
// activa un backend de TF.js antes de llamar a .load(). Lo forzamos
// explícitamente, con reintento en CPU si WebGL no está disponible.
let readyPromise = null

export function ensureTFReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      try {
        await tf.setBackend('webgl')
        await tf.ready()
      } catch (e) {
        console.warn('[VIGÍA] WebGL no disponible, usando CPU:', e)
        await tf.setBackend('cpu')
        await tf.ready()
      }
      return tf.getBackend()
    })()
  }
  return readyPromise
}

export function describeLoadError(err) {
  const msg = String(err?.message || err || '')
  if (/fetch|network|Failed to fetch|NetworkError/i.test(msg)) {
    return 'No hay conexión a internet para descargar el modelo. Verifica tu red e inténtalo de nuevo.'
  }
  if (/webgl|context/i.test(msg)) {
    return 'La tarjeta gráfica no está disponible; se reintentará usando el procesador.'
  }
  return `No se pudo cargar el modelo (${msg.slice(0, 120) || 'error desconocido'}).`
}
