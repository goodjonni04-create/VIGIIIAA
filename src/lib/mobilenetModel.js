import * as mobilenet from '@tensorflow-models/mobilenet'
import { ensureTFReady } from './tf.js'

// Carga única y compartida de MobileNet (Escáner del cliente + Inspección IA
// del empleado).
//
// CAUSA DEL ERROR ANTERIOR: se llamaba a mobilenet.load({ modelUrl }) sin
// indicar `version`. El paquete hace `modelConfig.version.toFixed(2)`, así que
// con version = undefined lanzaba "Cannot read properties of undefined
// (reading 'toFixed')". Además la URL usada era de un formato antiguo (layers)
// que mobilenet 2.x no puede leer (usa loadGraphModel).
// SOLUCIÓN: indicar version y alpha, y dejar que el paquete use su URL oficial.
let modelPromise = null

export function getMobileNet() {
  if (!modelPromise) {
    modelPromise = (async () => {
      await ensureTFReady()
      return mobilenet.load({ version: 2, alpha: 1.0 })
    })().catch((e) => {
      modelPromise = null // permite reintentar tras un fallo de red
      throw e
    })
  }
  return modelPromise
}
