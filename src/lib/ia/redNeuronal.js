// Red neuronal PERSONALIZADA para VIGÍA (TensorFlow.js, API estilo Keras).
// Predice la probabilidad de "riesgo alto" de un conductor a partir de sus
// indicadores. Misma arquitectura que la de Keras en python/vigia_ia.py.
import * as tf from '@tensorflow/tfjs'
import { ensureTFReady } from '../tf.js'
import { estandarizar } from './kmeans.js'

export const ENTRADAS = ['km_mes', 'frenados_bruscos', 'excesos_velocidad', 'alertas_somnolencia', 'alertas_distraccion', 'horas_conduccion']
export const ARQUITECTURA = `${ENTRADAS.length} → 12 (ReLU) → 6 (ReLU) → 1 (sigmoide)`

function barajar(n, seed = 7) {
  const idx = Array.from({ length: n }, (_, i) => i)
  let a = seed
  const rnd = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]] }
  return idx
}

export function construirModelo(nEntradas = ENTRADAS.length, lr = 0.01) {
  const m = tf.sequential()
  m.add(tf.layers.dense({ units: 12, activation: 'relu', inputShape: [nEntradas] }))
  m.add(tf.layers.dense({ units: 6, activation: 'relu' }))
  m.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }))
  m.compile({ optimizer: tf.train.adam(lr), loss: 'binaryCrossentropy', metrics: ['accuracy'] })
  return m
}

// filas: [{...ENTRADAS, riesgo_alto}] → entrena y devuelve modelo + métricas
export async function entrenar(filas, { epocas = 120, onEpoca } = {}) {
  await ensureTFReady()
  const X = filas.map((f) => ENTRADAS.map((c) => Number(f[c])))
  const y = filas.map((f) => Number(f.riesgo_alto))
  const { Z, mu, sd } = estandarizar(X)
  const orden = barajar(Z.length)
  const nTest = Math.round(Z.length * 0.25)
  const test = orden.slice(0, nTest), train = orden.slice(nTest)
  const xt = tf.tensor2d(train.map((i) => Z[i])), yt = tf.tensor2d(train.map((i) => [y[i]]))
  const xv = tf.tensor2d(test.map((i) => Z[i])), yv = tf.tensor2d(test.map((i) => [y[i]]))
  const modelo = construirModelo()
  const historial = []
  await modelo.fit(xt, yt, {
    epochs: epocas, batchSize: 16, validationData: [xv, yv], shuffle: true,
    callbacks: {
      onEpochEnd: async (e, logs) => {
        historial.push({ epoca: e + 1, loss: logs.loss, val_loss: logs.val_loss, acc: logs.acc ?? logs.accuracy, val_acc: logs.val_acc ?? logs.val_accuracy })
        if (onEpoca && (e % 4 === 0 || e === epocas - 1)) { onEpoca(historial[historial.length - 1]); await tf.nextFrame() }
      },
    },
  })
  const [loss, acc] = modelo.evaluate(xv, yv)
  const res = { loss: (await loss.data())[0], accuracy: (await acc.data())[0], parametros: modelo.countParams(), nTrain: train.length, nTest: test.length }
  tf.dispose([xt, yt, xv, yv, loss, acc])
  return { modelo, mu, sd, historial, ...res }
}

// Probabilidad de riesgo alto para un conductor (objeto con las ENTRADAS)
export function predecir({ modelo, mu, sd }, fila) {
  return tf.tidy(() => {
    const x = tf.tensor2d([ENTRADAS.map((c, j) => (Number(fila[c]) - mu[j]) / sd[j])])
    return modelo.predict(x).dataSync()[0]
  })
}
