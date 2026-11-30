import { useCallback, useEffect, useRef, useState } from 'react'
import { createDashcamRecorder, isRecordingSupported } from '../lib/recorder.js'
import * as clipsDb from '../lib/clipsDb.js'
import { getSessionId } from '../lib/auth.js'

// Grabación de respaldo para una cámara (conductor o vía). Hace tres cosas:
//  1. Mantiene un buffer de los últimos segundos (automático, al activar la cámara).
//  2. "Guardar este momento": guarda el buffer + unos segundos después.
//  3. "Grabar": grabación manual continua hasta pulsar "Detener grabación".
// Todo queda en IndexedDB (ver clipsDb.js), por cuenta y por día.
export default function useCamRecorder(source) {
  const recRef = useRef(null)
  const uidRef = useRef(getSessionId())
  const lastAutoRef = useRef(0)
  const noteTimerRef = useRef(null)

  const [buffering, setBuffering] = useState(false)
  const [manual, setManual] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState('')
  const [version, setVersion] = useState(0)

  const flash = useCallback((msg, ms = 5000) => {
    setSaved(msg)
    clearTimeout(noteTimerRef.current)
    noteTimerRef.current = setTimeout(() => setSaved(''), ms)
  }, [])

  const handleClip = useCallback(async (clip) => {
    const uid = uidRef.current
    if (!uid) return
    try {
      await clipsDb.addClip(uid, { ...clip, source })
      setVersion((v) => v + 1)
      flash(`Clip guardado (${source === 'via' ? 'vía' : 'conductor'}): ${clip.reasonLabel}`)
    } catch (e) {
      console.error('[VIGÍA] no se pudo guardar el clip:', e)
      setNote('No se pudo guardar el video (almacenamiento lleno o bloqueado por el navegador).')
    }
  }, [source, flash])

  /** Llamar cuando la cámara ya está encendida. */
  const attach = useCallback((stream) => {
    recRef.current?.stop()
    if (!uidRef.current) { setNote('Inicia sesión para guardar grabaciones.'); return }
    if (!isRecordingSupported()) { setNote('La grabación de respaldo no está disponible en este navegador.'); return }
    lastAutoRef.current = 0
    const rec = createDashcamRecorder({
      stream,
      onClipReady: handleClip,
      onError: (e) => {
        console.error('[VIGÍA] grabación:', e)
        setNote('La grabación se interrumpió en este navegador.')
        setBuffering(false)
        setManual(false)
      },
    })
    recRef.current = rec
    rec.start()
    setBuffering(true)
    setNote('')
  }, [handleClip])

  /** Llamar al apagar la cámara: lo que esté a medias se guarda. */
  const detach = useCallback(() => {
    recRef.current?.stop({ flush: true })
    recRef.current = null
    setBuffering(false)
    setManual(false)
    setElapsed(0)
  }, [])

  const saveMoment = useCallback(() => {
    if (!recRef.current?.isRunning()) return
    recRef.current.triggerSave('manual', 'Guardado manual')
    flash('Guardando este momento… el clip aparecerá en unos 30 s (incluye el margen posterior).', 6000)
  }, [flash])

  /** Guardado automático por alerta, con enfriamiento para no llenar el almacenamiento. */
  const autoSave = useCallback((key, label, cooldownMs = 60000) => {
    if (!recRef.current?.isRunning()) return
    const now = Date.now()
    if (now - lastAutoRef.current < cooldownMs) return
    lastAutoRef.current = now
    recRef.current.triggerSave(key, label)
  }, [])

  const toggleManual = useCallback(() => {
    const rec = recRef.current
    if (!rec?.isRunning()) return
    if (rec.isSessionActive()) {
      rec.stopSession()
      setManual(false)
      setElapsed(0)
      flash('Grabación detenida, guardando…', 4000)
    } else {
      rec.startSession('rec', 'Grabación manual')
      setManual(true)
      setElapsed(0)
    }
  }, [flash])

  useEffect(() => {
    if (!manual) return
    const t0 = Date.now()
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000)
    return () => clearInterval(id)
  }, [manual])

  // Al salir del panel se guarda lo pendiente y se suelta la grabación.
  useEffect(() => () => {
    recRef.current?.stop({ flush: true })
    recRef.current = null
    clearTimeout(noteTimerRef.current)
  }, [])

  return { uid: uidRef.current, buffering, manual, elapsed, note, saved, version, attach, detach, saveMoment, autoSave, toggleManual }
}

export function fmtElapsed(s) {
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
