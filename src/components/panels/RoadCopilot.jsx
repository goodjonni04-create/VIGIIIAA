import { useEffect, useRef, useState } from 'react'
import { IcScanner, IcWarning } from '../Icons.jsx'
import { loadObjectModel, detectRoadObjects, createTracker } from '../../lib/objects.js'
import { createAlerter } from '../../lib/alerts.js'
import { describeLoadError } from '../../lib/tf.js'
import { openCamera, stopStream as stopMediaStream, describeCameraError } from '../../lib/camera.js'
import useCamRecorder, { fmtElapsed } from '../../hooks/useCamRecorder.js'
import Grabaciones from './Grabaciones.jsx'

const COLOR_BY_RISK = { 3: '#ef3b3b', 2: '#e8a33d', 1: '#27c96a' }
const LEVEL_TEXT = { 0: 'Bajo', 1: 'Medio', 2: 'Alto' }

// Color de un semáforo: busca píxeles brillantes y saturados dentro de la caja.
function trafficLightColor(video, t) {
  try {
    const c = document.createElement('canvas')
    c.width = 24
    c.height = 48
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(video, t.x, t.y, Math.max(1, t.w), Math.max(1, t.h), 0, 0, c.width, c.height)
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    const n = { rojo: 0, amarillo: 0, verde: 0 }
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255
      const max = Math.max(r, g, b), min = Math.min(r, g, b)
      const v = max, s = max ? (max - min) / max : 0
      if (v < 0.7 || s < 0.45) continue
      let h = 0
      const dd = max - min
      if (max === r) h = ((g - b) / dd + (g < b ? 6 : 0)) * 60
      else if (max === g) h = ((b - r) / dd + 2) * 60
      else h = ((r - g) / dd + 4) * 60
      if (h < 20 || h >= 340) n.rojo++
      else if (h >= 35 && h < 65) n.amarillo++
      else if (h >= 90 && h < 175) n.verde++
    }
    const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0]
    return best[1] >= 3 ? best[0] : null
  } catch {
    return null
  }
}

// Convierte los objetos confirmados en avisos para el conductor.
function buildAlerts(tracks, vw, vh, video) {
  const out = []
  for (const t of tracks) {
    const cx = (t.x + t.w / 2) / vw
    const hFrac = t.h / vh
    const inPath = cx > 0.25 && cx < 0.75
    if ((t.cls === 'person' || t.cls === 'bicycle' || t.cls === 'motorcycle') && inPath && hFrac > 0.4) {
      out.push({ key: 'ped-' + t.cls, level: 'bad', prio: 5, text: `${t.es} muy cerca al frente. Reduce la velocidad.` })
    } else if ((t.cls === 'person' || t.cls === 'bicycle' || t.cls === 'motorcycle') && hFrac > 0.2) {
      out.push({ key: 'ped-side-' + t.cls, level: 'warn', prio: 3, text: `${t.es} cerca de la vía.` })
    }
    if (['car', 'bus', 'truck'].includes(t.cls) && inPath && (t.w * t.h) / (vw * vh) > 0.22) {
      out.push({ key: 'veh-close', level: 'bad', prio: 4, text: 'Vehículo muy cerca. Mantén la distancia.' })
    }
    if (t.cls === 'stop sign' && t.h / vh > 0.08) {
      out.push({ key: 'stop', level: 'warn', prio: 4, text: 'Señal de PARE adelante.' })
    }
    if (t.cls === 'traffic light' && t.h / vh > 0.06) {
      const col = trafficLightColor(video, t)
      if (col === 'rojo') out.push({ key: 'tl-red', level: 'bad', prio: 4, text: 'Semáforo en rojo. Detente.' })
      else if (col === 'amarillo') out.push({ key: 'tl-yel', level: 'warn', prio: 3, text: 'Semáforo en ámbar. Prepárate para frenar.' })
    }
    if (['dog', 'cat', 'horse', 'cow'].includes(t.cls) && inPath && hFrac > 0.15) {
      out.push({ key: 'animal', level: 'warn', prio: 3, text: `${t.es} en la vía. Precaución.` })
    }
  }
  return out.sort((a, b) => b.prio - a.prio)
}

export default function RoadCopilot() {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const rafRef = useRef(null)
  const busyRef = useRef(false)
  const trackerRef = useRef(createTracker())
  const alerterRef = useRef(createAlerter(7000))
  const soundRef = useRef(true)
  const lastLogRef = useRef({})
  // Grabación de respaldo de la vía: clip automático ante riesgo alto, guardado manual o grabación continua.
  const rec = useCamRecorder('via')

  const [modelStatus, setModelStatus] = useState('Cargando modelo…')
  const [modelError, setModelError] = useState('')
  const [active, setActive] = useState(false)
  const [cameraError, setCameraError] = useState(false)
  const [sound, setSound] = useState(true)
  const [boxes, setBoxes] = useState([])
  const [banner, setBanner] = useState(null)
  const [counts, setCounts] = useState({})
  const [level, setLevel] = useState(0)
  const [log, setLog] = useState([])
  const [tryN, setTryN] = useState(0)
  const [cameraMsg, setCameraMsg] = useState('')
  const [showRecordings, setShowRecordings] = useState(false)

  useEffect(() => { soundRef.current = sound }, [sound])

  useEffect(() => {
    let cancelled = false
    setModelStatus('Cargando modelo…')
    setModelError('')
    loadObjectModel()
      .then(() => { if (!cancelled) setModelStatus('Modelo listo') })
      .catch((e) => {
        if (cancelled) return
        console.error('[VIGÍA] Falló el detector de objetos:', e)
        setModelStatus('Error al cargar el modelo')
        setModelError(describeLoadError(e))
      })
    return () => { cancelled = true }
  }, [tryN])

  useEffect(() => () => { stopLoop(); stopStream(); window.speechSynthesis?.cancel() }, [])

  function stopStream() {
    stopMediaStream(streamRef.current)
    streamRef.current = null
  }
  function stopLoop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }

  async function activate() {
    try {
      // Cámara trasera si existe (móvil en el tablero); si no, la que haya.
      setCameraMsg('')
      const stream = await openCamera({ facingMode: { ideal: 'environment' }, width: 960, height: 540 })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        try { await videoRef.current.play() } catch { /* autoplay */ }
      }
      trackerRef.current = createTracker()
      setCameraError(false)
      setActive(true)
      rec.attach(stream)
    } catch (e) {
      console.error('[VIGÍA] getUserMedia falló:', e)
      setCameraMsg(describeCameraError(e))
      setCameraError(true)
      setActive(true)
    }
  }

  function stop() {
    stopLoop()
    rec.detach() // guarda lo que estaba a medias antes de soltar la cámara
    stopStream()
    window.speechSynthesis?.cancel()
    setActive(false)
    setBoxes([])
    setBanner(null)
    setCounts({})
    setLevel(0)
  }

  useEffect(() => {
    if (!active || cameraError || modelStatus !== 'Modelo listo') return
    let last = 0
    const loop = async (t) => {
      rafRef.current = requestAnimationFrame(loop)
      const video = videoRef.current
      if (!video || video.readyState < 2 || !video.videoWidth) return
      if (busyRef.current || t - last < 140) return
      last = t
      busyRef.current = true
      try {
        const raw = await detectRoadObjects(video)
        const tracks = trackerRef.current(raw)
        const vw = video.videoWidth
        const vh = video.videoHeight

        setBoxes(tracks.map((k) => ({
          id: k.id, label: `${k.es} ${Math.round(k.score * 100)}%`, color: COLOR_BY_RISK[k.risk],
          x: (k.x / vw) * 100, y: (k.y / vh) * 100, w: (k.w / vw) * 100, h: (k.h / vh) * 100,
        })))
        const c = {}
        tracks.forEach((k) => { c[k.es] = (c[k.es] || 0) + 1 })
        setCounts(c)

        const alerts = buildAlerts(tracks, vw, vh, video)
        const top = alerts[0] || null
        setBanner(top)
        setLevel(alerts.some((a) => a.level === 'bad') ? 2 : alerts.length ? 1 : 0)
        // Riesgo alto (semáforo en rojo, peatón muy cerca…): se guarda un clip de la vía.
        if (top && top.level === 'bad') rec.autoSave('via-' + top.key, 'Riesgo en la vía: ' + top.text.replace(/\.$/, ''))
        if (top) {
          const fired = alerterRef.current(top.key, top.text, top.level, soundRef.current)
          const now = Date.now()
          if (fired || now - (lastLogRef.current[top.key] || 0) > 8000) {
            lastLogRef.current[top.key] = now
            setLog((prev) => [{ id: now, text: top.text, level: top.level, hora: new Date().toLocaleTimeString('es-PE') }, ...prev].slice(0, 8))
          }
        }
      } catch (e) {
        console.error('[VIGÍA] detección:', e)
      } finally {
        busyRef.current = false
      }
    }
    rafRef.current = requestAnimationFrame(loop)
    return () => stopLoop()
  }, [active, cameraError, modelStatus])

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const people = (counts['Peatón'] || 0)
  const vehicles = (counts['Auto'] || 0) + (counts['Bus'] || 0) + (counts['Camión'] || 0) + (counts['Moto'] || 0) + (counts['Bicicleta'] || 0)

  return (
    <div>
      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Objetos en escena</div><div className="stat-value">{total}</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Peatones</div><div className="stat-value">{people}</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Vehículos</div><div className="stat-value">{vehicles}</div></div></div>
        <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">Nivel de riesgo</div><div className={'stat-value ' + (level === 2 ? 'bad' : level === 1 ? 'warn' : 'ok')}>{LEVEL_TEXT[level]}</div></div></div>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card-glass p-0 overflow-hidden">
            <div className="d-flex justify-content-between align-items-center px-3 py-2" style={{ borderBottom: '1px solid var(--line)' }}>
              <strong style={{ fontSize: 14 }}>Cámara — vía y entorno</strong>
              <span className={'pill-tag' + (modelStatus === 'Modelo listo' ? ' ok' : modelError ? ' bad' : ' warn')}>{modelStatus}</span>
            </div>
            <div className="cam-wrap">
              <video ref={videoRef} autoPlay playsInline muted></video>
              <div className="cam-hud">
                {!active && (
                  <div className="cam-empty">
                    <div className="cam-empty-icon"><IcScanner /></div>
                    <div>Apoya el celular en el tablero apuntando a la vía<br />y activa la cámara.</div>
                    <button className="btn btn-red btn-sm mt-1" onClick={activate}>Activar cámara</button>
                  </div>
                )}
                {active && cameraError && (
                  <div className="cam-empty">
                    <div className="cam-empty-icon"><IcWarning /></div>
                    <div style={{ maxWidth: 420 }}>{cameraMsg || 'No se pudo acceder a la cámara. Verifica los permisos del navegador.'}</div>
                    <button className="btn btn-outline-soft btn-sm mt-1" onClick={stop}>Volver</button>
                  </div>
                )}
                {active && !cameraError && (
                  <>
                    <div className="cam-badge"><span className="dot"></span> En vivo</div>
                    {banner && (
                      <div className={'copilot-alert ' + banner.level}><IcWarning style={{ width: 18, height: 18 }} /> {banner.text}</div>
                    )}
                    <div style={{ position: 'absolute', inset: 0 }}>
                      {boxes.map((b) => (
                        <div key={b.id} className="box" style={{ left: b.x + '%', top: b.y + '%', width: b.w + '%', height: b.h + '%', borderColor: b.color }}>
                          <span style={{ background: b.color, color: '#fff' }}>{b.label}</span>
                        </div>
                      ))}
                    </div>
                    <div className="cam-controls">
                      <button className="btn btn-outline-soft btn-sm" style={{ pointerEvents: 'auto', background: 'rgba(0,0,0,.55)', color: '#fff' }} onClick={() => setSound((s) => !s)}>
                        Voz y sonido: {sound ? 'sí' : 'no'}
                      </button>
                      {rec.buffering && (
                        <>
                          <button
                            className={'btn btn-sm ' + (rec.manual ? 'btn-red' : 'btn-outline-soft')}
                            style={{ pointerEvents: 'auto', ...(rec.manual ? {} : { background: 'rgba(0,0,0,.55)', color: '#fff' }) }}
                            onClick={rec.toggleManual}
                          >
                            {rec.manual ? `■ Detener grabación · ${fmtElapsed(rec.elapsed)}` : '● Grabar'}
                          </button>
                          <button className="btn btn-outline-soft btn-sm" style={{ pointerEvents: 'auto', background: 'rgba(0,0,0,.55)', color: '#fff' }} onClick={rec.saveMoment}>Guardar este momento</button>
                        </>
                      )}
                      <button className="btn btn-outline-soft btn-sm" style={{ pointerEvents: 'auto', background: 'rgba(0,0,0,.55)', color: '#fff' }} onClick={stop}>Detener</button>
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="px-3 py-2 feature-note">
              {modelError && (
                <div style={{ color: 'var(--red)' }}>
                  {modelError} <a style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setTryN((n) => n + 1)}>Reintentar</a>
                </div>
              )}
              {rec.note && <div style={{ color: 'var(--amber)' }}>{rec.note}</div>}
              {rec.saved && <div style={{ color: 'var(--green)' }}>{rec.saved}</div>}
              El copiloto es una ayuda: no reemplaza tu atención al volante.
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card-glass mb-3">
            <strong style={{ fontSize: 14 }}>Objetos detectados</strong>
            <div className="mt-2" style={{ fontSize: 13 }}>
              {total === 0 ? <span style={{ color: 'var(--text-dim)' }}>Aún no hay detecciones.</span> : Object.entries(counts).map(([k, n]) => (
                <div className="list-row" key={k} style={{ padding: '5px 0' }}><span>{k}</span><strong>{n}</strong></div>
              ))}
            </div>
          </div>
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Avisos del copiloto</strong>
            <div className="mt-2" style={{ fontSize: 12.5, maxHeight: 220, overflowY: 'auto' }}>
              {log.length === 0 && <div className="feature-note">Sin avisos todavía.</div>}
              {log.map((l) => (
                <div key={l.id} style={{ padding: '5px 0', borderBottom: '1px solid var(--line)' }}>
                  <span style={{ color: l.level === 'bad' ? 'var(--red)' : 'var(--amber)', fontWeight: 600 }}>{l.hora}</span> {l.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3 mt-1">
        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <strong style={{ fontSize: 14 }}>Respaldo de video</strong>
            <button className="btn btn-outline-soft btn-sm" onClick={() => setShowRecordings((v) => !v)}>
              {showRecordings ? 'Ocultar grabaciones' : 'Ver grabaciones'}
            </button>
          </div>
          {showRecordings && <Grabaciones uid={rec.uid} refreshKey={rec.version} />}
        </div>
      </div>
    </div>
  )
}
