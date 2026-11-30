// Grabador tipo "dashcam" para la cámara del conductor, 100% en el
// navegador (MediaRecorder), sin subir nada a ningún servidor.
//
// Cómo funciona:
//  - Graba en segmentos CORTOS e independientes (cada uno es un archivo
//    webm completo y reproducible por sí solo: se reinicia el MediaRecorder
//    al final de cada segmento en vez de usar un solo stream largo, así no
//    hay problemas para reproducir clips armados con varios segmentos).
//  - Mantiene los últimos N segmentos en un "buffer" en memoria (nunca se
//    escriben a disco si no pasa nada relevante).
//  - Cuando llega un aviso (somnolencia, distracción, cansancio) o el
//    usuario pulsa "Guardar este momento", se toma una foto del buffer
//    actual (margen ANTES del evento) y se espera un par de segmentos más
//    (margen DESPUÉS del evento); el conjunto se entrega como un clip.
//  - Quien use este módulo decide qué hacer con el clip (guardarlo en
//    IndexedDB, etc.) a través de `onClipReady`.
const DEFAULT_SEGMENT_MS = 15000 // duración de cada segmento
const DEFAULT_BUFFER_SEGMENTS = 4 // ~60s de margen antes del evento
const DEFAULT_POST_SEGMENTS = 2 // ~30s de margen después del evento
// Una grabación manual larga se corta en clips de este largo (para no llenar la memoria).
const SESSION_MAX_MS = 10 * 60 * 1000

function pickMimeType() {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ]
  for (const type of candidates) {
    if (window.MediaRecorder?.isTypeSupported?.(type)) return type
  }
  return ''
}

export function isRecordingSupported() {
  return typeof window !== 'undefined' && !!window.MediaRecorder && !!pickMimeType()
}

export function createDashcamRecorder({
  stream,
  segmentMs = DEFAULT_SEGMENT_MS,
  bufferSegments = DEFAULT_BUFFER_SEGMENTS,
  postSegments = DEFAULT_POST_SEGMENTS,
  onClipReady, // ({ startedAt, endedAt, reason, reasonLabel, blobs }) => void
  onError, // (Error) => void
}) {
  const mimeType = pickMimeType()
  let running = false
  let currentRecorder = null
  let segmentTimer = null
  const ringBuffer = [] // { blob, startedAt, endedAt }
  const pendings = [] // clips en armado: { preList, postList, postNeeded, reason, reasonLabel }
  let session = null // grabación manual continua: { reason, reasonLabel, segs, ending }
  let flushing = false // al detener, entrega lo que haya en vez de descartarlo

  function pushToRing(seg) {
    ringBuffer.push(seg)
    while (ringBuffer.length > bufferSegments) ringBuffer.shift()
  }

  function finalizePending(p) {
    const allSegs = [...p.preList, ...p.postList]
    if (allSegs.length === 0) return
    const startedAt = allSegs[0].startedAt
    const endedAt = allSegs[allSegs.length - 1].endedAt
    onClipReady?.({
      startedAt,
      endedAt,
      reason: p.reason,
      reasonLabel: p.reasonLabel,
      blobs: allSegs.map((s) => s.blob),
    })
  }

  function finalizeSession() {
    const s = session
    session = null
    if (!s || !s.segs.length) return
    onClipReady?.({
      startedAt: s.segs[0].startedAt,
      endedAt: s.segs[s.segs.length - 1].endedAt,
      reason: s.reason,
      reasonLabel: s.reasonLabel,
      blobs: s.segs.map((x) => x.blob),
    })
  }

  function onSegmentComplete(seg) {
    pushToRing(seg)
    for (let i = pendings.length - 1; i >= 0; i--) {
      const p = pendings[i]
      p.postList.push(seg)
      if (p.postList.length >= p.postNeeded) {
        pendings.splice(i, 1)
        finalizePending(p)
      }
    }
    if (session) {
      session.segs.push(seg)
      const tooLong = seg.endedAt - session.segs[0].startedAt >= SESSION_MAX_MS
      if (session.ending || tooLong) {
        const next = session.ending ? null : { reason: session.reason, reasonLabel: session.reasonLabel, segs: [], ending: false }
        finalizeSession()
        session = next
      }
    }
  }

  // Al detener con flush: los clips a medio armar y la grabación manual se entregan con lo que tengan.
  function flushAll() {
    for (const p of pendings.splice(0)) finalizePending(p)
    finalizeSession()
    ringBuffer.length = 0
  }

  function recordOneSegment() {
    if (!running) return
    const chunks = []
    const startedAt = Date.now()
    let recorder
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    } catch (e) {
      onError?.(e)
      running = false
      return
    }
    currentRecorder = recorder
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data)
    }
    recorder.onerror = (e) => onError?.(e.error || new Error('Error de MediaRecorder'))
    recorder.onstop = () => {
      const endedAt = Date.now()
      if (chunks.length) {
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' })
        onSegmentComplete({ blob, startedAt, endedAt })
      }
      if (flushing) { flushing = false; flushAll() }
      if (running) recordOneSegment()
    }
    try {
      recorder.start()
    } catch (e) {
      onError?.(e)
      running = false
      return
    }
    segmentTimer = setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop()
    }, segmentMs)
  }

  return {
    start() {
      if (running) return
      if (!mimeType || !window.MediaRecorder) {
        onError?.(new Error('Este navegador no soporta grabación de video (MediaRecorder).'))
        return
      }
      running = true
      recordOneSegment()
    },
    /**
     * Detiene la grabación. Con { flush: true } los clips que estaban por
     * completarse y la grabación manual en curso se guardan con lo que haya.
     */
    stop({ flush = false } = {}) {
      running = false
      if (segmentTimer) clearTimeout(segmentTimer)
      segmentTimer = null
      const rec = currentRecorder
      currentRecorder = null
      if (flush && rec && rec.state !== 'inactive') {
        flushing = true // el onstop del segmento entrega el video y luego llama a flushAll()
        try { rec.stop() } catch { flushing = false; flushAll() }
        return
      }
      if (rec && rec.state !== 'inactive') {
        // Sin flush se descarta el segmento a medio grabar.
        rec.ondataavailable = null
        rec.onstop = null
        try { rec.stop() } catch { /* ya estaba detenido */ }
      }
      if (flush) flushAll()
      ringBuffer.length = 0
      pendings.length = 0
      session = null
    },
    /** Empieza una grabación manual continua (se guarda como un clip al llamar a stopSession). */
    startSession(reason = 'rec', reasonLabel = 'Grabación manual') {
      if (!running || session) return
      session = { reason, reasonLabel, segs: [], ending: false }
    },
    /** Termina la grabación manual: corta el segmento en curso y la guarda. */
    stopSession() {
      if (!session) return
      session.ending = true
      if (segmentTimer) clearTimeout(segmentTimer)
      segmentTimer = null
      const rec = currentRecorder
      if (rec && rec.state !== 'inactive') {
        try { rec.stop() } catch { finalizeSession() }
      } else {
        finalizeSession()
      }
    },
    isSessionActive() {
      return !!session
    },
    /** Dispara el guardado de un clip: usa el buffer actual + próximos segmentos. */
    triggerSave(reason, reasonLabel) {
      if (!running) return
      pendings.push({
        preList: [...ringBuffer],
        postList: [],
        postNeeded: postSegments,
        reason,
        reasonLabel,
      })
    },
    isRunning() {
      return running
    },
  }
}
