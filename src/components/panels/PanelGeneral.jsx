import { useEffect, useRef, useState } from 'react'
import { IcScanner, IcWarning, IcExpand } from '../Icons.jsx'
import RoadCopilot from './RoadCopilot.jsx'
import { createAttentionMonitor } from '../../lib/attention.js'
import { createAlerter } from '../../lib/alerts.js'
import { loadFaceModels, detectFaces } from '../../lib/faceapi.js'
import { loadHandModel, detectHands, suppressFaceOverlappedHands } from '../../lib/hands.js'
import { estimateCapColor } from '../../lib/capColor.js'
import { describeLoadError } from '../../lib/tf.js'
import { openCamera, stopStream as stopMediaStream, describeCameraError } from '../../lib/camera.js'
import useCamRecorder, { fmtElapsed } from '../../hooks/useCamRecorder.js'
import Grabaciones from './Grabaciones.jsx'

// ============================================================
// DETECTORES ACTIVOS: rostro + mano + color de gorra.
// - rostro: face-api TinyFaceDetector (/public/models)
// - mano: MediaPipe HandLandmarker (GPU) con supresión de
//   falsos positivos sobre el rostro (nariz/lentes).
// - gorra: muestreo de la franja sobre el rostro, excluye piel,
//   color dominante en español con voto suavizado.
// Cada modelo carga independiente: si uno falla, el otro sigue.
// ============================================================
const ENABLED_CLASSES = ['rostro', 'mano', 'gorra']

// Voto suavizado del color: moda de los últimos N frames
const CAP_SMOOTH_N = 7

const BOX_COLORS = {
  rostro: '#27c96a',
  mano: '#e8a33d',
}

// Motivo corto y en español para cada tipo de alerta, usado como etiqueta
// del clip guardado en las Grabaciones.
const REASON_LABELS = {
  sleep: 'Somnolencia',
  away: 'Distracción',
  tired: 'Cansancio',
  noface: 'Sin rostro',
}

function DriverPanel() {
  const videoRef = useRef(null)
  const camWrapRef = useRef(null)
  const rafRef = useRef(null)
  const detectingRef = useRef(false)
  const streamRef = useRef(null)
  const faceOkRef = useRef(false)
  const handOkRef = useRef(false)
  // Último rostro visto: si la cara se pierde un momento (gorra, giro),
  // se sigue usando ~1.5s para suprimir la mano fantasma de nariz/lentes.
  const lastFaceRef = useRef(null) // {box, at}
  // Historial de colores de gorra para voto suavizado
  const capHistRef = useRef([]) // [{name, hex, conf}]
  // Atención del conductor (ojos cerrados / cabeza girada) + alertas de voz
  const monitorRef = useRef(createAttentionMonitor())
  const alerterRef = useRef(createAlerter(8000))
  const soundRef = useRef(true)
  // Grabación estilo dashcam: clips guardados en IndexedDB cuando salta una
  // alerta, al pulsar "Guardar este momento" o con la grabación manual.
  const rec = useCamRecorder('conductor')

  const [active, setActive] = useState(false)
  const [cameraError, setCameraError] = useState(false)
  const [modelStatus, setModelStatus] = useState('Cargando modelos…')
  const [modelError, setModelError] = useState('')
  const [debug, setDebug] = useState('esperando cámara…')
  const [fullscreen, setFullscreen] = useState(false)
  const [attn, setAttn] = useState(null)
  const [sound, setSound] = useState(true)

  const [accuracyBadge, setAccuracyBadge] = useState('— %')
  const [stats, setStats] = useState({ faces: 0, hands: 0, cap: null, accuracy: '—', total: 0 })
  const [classesSeen, setClassesSeen] = useState('Aún no hay detecciones.')
  const [log, setLog] = useState([])
  const [boxes, setBoxes] = useState([])
  const [cameraMsg, setCameraMsg] = useState('')
  const [showRecordings, setShowRecordings] = useState(false)

  useEffect(() => { soundRef.current = sound }, [sound])

  function refreshStatus() {
    if (faceOkRef.current && handOkRef.current) {
      setModelStatus('Modelos listos')
      setModelError('')
    } else if (faceOkRef.current || handOkRef.current) {
      setModelStatus(faceOkRef.current ? 'Solo rostro (manos falló)' : 'Solo manos (rostro falló)')
    } else {
      setModelStatus('Cargando modelos…')
    }
  }

  useEffect(() => {
    let cancelled = false
    loadFaceModels()
      .then(() => { if (!cancelled) { faceOkRef.current = true; refreshStatus() } })
      .catch((e) => {
        if (cancelled) return
        console.error('[VIGÍA] Falló face-api:', e)
        setModelError((p) => (p ? p + ' ' : '') + 'Rostro: ' + describeLoadError(e))
        refreshStatus()
      })
    loadHandModel()
      .then(() => { if (!cancelled) { handOkRef.current = true; refreshStatus() } })
      .catch((e) => {
        if (cancelled) return
        console.error('[VIGÍA] Falló manos:', e)
        setModelError((p) => (p ? p + ' ' : '') + 'Manos: ' + describeLoadError(e))
        refreshStatus()
      })
    return () => {
      cancelled = true
      stopLoop()
      stopStream()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function stopStream() {
    stopMediaStream(streamRef.current)
    streamRef.current = null
  }

  function stopLoop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }

  const activateCamera = async () => {
    setDebug('pidiendo permiso de cámara…')
    setCameraMsg('')
    try {
      const stream = await openCamera({ width: 640, height: 480, facingMode: 'user' })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        try { await videoRef.current.play() } catch (e) { console.warn('[VIGÍA] play() falló:', e) }
      }
      setCameraError(false)
      setActive(true)
      capHistRef.current = []
      setDebug(`cámara OK: ${stream.getVideoTracks()[0]?.label || 'sin etiqueta'}`)
      // Arranca la grabación en segundo plano (no bloquea la detección en vivo).
      rec.attach(stream)
    } catch (e) {
      console.error('[VIGÍA] getUserMedia falló:', e)
      setCameraMsg(describeCameraError(e))
      setCameraError(true)
      setActive(true)
      setDebug(`ERROR: ${e?.name || 'cámara'}`)
    }
  }

  const stopCamera = () => {
    stopLoop()
    rec.detach() // guarda lo que estaba a medias antes de soltar la cámara
    stopStream()
    setActive(false)
    setBoxes([])
    setLog([])
    setAccuracyBadge('— %')
    setStats({ faces: 0, hands: 0, cap: null, accuracy: '—', total: 0 })
    setClassesSeen('Aún no hay detecciones.')
    setDebug('cámara detenida')
    lastFaceRef.current = null
    capHistRef.current = []
    monitorRef.current = createAttentionMonitor()
    setAttn(null)
    window.speechSynthesis?.cancel()
  }

  useEffect(() => {
    if (!active || cameraError) return
    let lastDetect = 0
    let lastLogAt = 0
    let frames = 0

    const loop = async (t) => {
      rafRef.current = requestAnimationFrame(loop)
      const video = videoRef.current
      if (!video) return
      frames++
      if (video.readyState < 2 || video.videoWidth === 0) {
        if (frames % 60 === 0) setDebug(`esperando video… readyState=${video.readyState}`)
        return
      }
      if (!faceOkRef.current && !handOkRef.current) {
        if (frames % 60 === 0) setDebug('esperando modelos…')
        return
      }
      if (detectingRef.current) return
      if (t - lastDetect < 250) return
      lastDetect = t

      detectingRef.current = true
      try {
        const [facesR, handsR] = await Promise.all([
          (async () => {
            if (!ENABLED_CLASSES.includes('rostro') || !faceOkRef.current) return []
            try { return await detectFaces(video) } catch (e) { console.error('[VIGÍA] detectFaces:', e); return [] }
          })(),
          (async () => {
            if (!ENABLED_CLASSES.includes('mano') || !handOkRef.current) return []
            try { return await detectHands(video) } catch (e) { console.error('[VIGÍA] detectHands:', e); return [] }
          })(),
        ])
        // Filtra "manos" halladas dentro del rostro (nariz, lentes, boca):
        // una mano real al lado/levantada casi no se solapa con la cara.
        // Si la cara se perdió este frame (gorra/giro), usa el último rostro
        // visto hace menos de 1.5s para que el fantasma no reaparezca.
        const now = performance.now()
        if (facesR.length) {
          const biggest = facesR.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a))
          lastFaceRef.current = { box: biggest, at: now }
        }
        const recentFace = lastFaceRef.current && now - lastFaceRef.current.at < 1500
          ? [lastFaceRef.current.box]
          : []
        const facesForFilter = facesR.length ? facesR : recentFace
        const hands = suppressFaceOverlappedHands(handsR, facesForFilter)
        const suppressed = handsR.length - hands.length
        const faces = facesR

        // Atención del conductor: usa el rostro más grande de la escena
        const driver = faces.length ? faces.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a)) : null
        const attention = monitorRef.current.update(driver, now)
        setAttn(attention)
        if (attention.alert) alerterRef.current(attention.alert.key, attention.alert.text, attention.alert.level, soundRef.current)
        // Guarda un clip automáticamente por episodio de alerta, con un
        // enfriamiento de 60s para no llenar el almacenamiento si la
        // alerta se mantiene (p. ej. somnolencia sostenida).
        if (attention.alert) rec.autoSave(attention.alert.key, REASON_LABELS[attention.alert.key] || attention.alert.text)

        // Color de gorra: muestreo barato (~1ms) sobre el rostro mayor.
        // Voto suavizado: la moda de los últimos N frames evita parpadeo.
        let capBox = null
        if (ENABLED_CLASSES.includes('gorra') && faces.length) {
          const biggest = faces.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a))
          try {
            const cap = estimateCapColor(video, biggest)
            if (cap) {
              capBox = cap.box
              capHistRef.current.push({ name: cap.name, hex: cap.hex, conf: cap.confidence })
              if (capHistRef.current.length > CAP_SMOOTH_N) capHistRef.current.shift()
            }
          } catch (e) { console.error('[VIGÍA] gorra:', e) }
        } else if (!faces.length && capHistRef.current.length) {
          capHistRef.current.shift()
        }
        let capStable = null
        if (capHistRef.current.length >= 3) {
          const counts = {}
          for (const c of capHistRef.current) {
            counts[c.name] = counts[c.name] || { n: 0, conf: 0, hex: c.hex }
            counts[c.name].n++
            counts[c.name].conf += c.conf
          }
          let bestName = null
          let bestN = 0
          for (const [name, v] of Object.entries(counts)) {
            if (v.n > bestN) {
              bestN = v.n
              bestName = name
            }
          }
          const v = counts[bestName]
          capStable = { name: bestName, hex: v.hex, conf: v.conf / v.n }
        }

        const vw = video.videoWidth
        const vh = video.videoHeight

        const faceBoxes = faces.map((f, i) => ({
          id: `r${i}`, cls: 'rostro', conf: Math.round(f.score * 100),
          x: (f.x / vw) * 100, y: (f.y / vh) * 100, w: (f.width / vw) * 100, h: (f.height / vh) * 100,
        }))
        const handBoxes = hands.map((h, i) => ({
          id: `m${i}`, cls: 'mano', conf: Math.round(h.score * 100),
          x: (h.x / vw) * 100, y: (h.y / vh) * 100, w: (h.width / vw) * 100, h: (h.height / vh) * 100,
        }))
        const capBoxes =
          capStable && capBox && faces.length
            ? [{
                id: 'g0', cls: `gorra ${capStable.name}`, conf: Math.round(capStable.conf * 100),
                x: (capBox.x / vw) * 100, y: (capBox.y / vh) * 100,
                w: (capBox.width / vw) * 100, h: (capBox.height / vh) * 100,
                color: capStable.hex,
              }]
            : []
        const newBoxes = [...faceBoxes, ...handBoxes, ...capBoxes]
        setBoxes(newBoxes)

        if (newBoxes.length > 0) {
          const avg = Math.round(newBoxes.reduce((s, b) => s + b.conf, 0) / newBoxes.length)
          setAccuracyBadge(avg + '%')
          setStats({ faces: faceBoxes.length, hands: handBoxes.length, cap: capStable, accuracy: avg + '%', total: newBoxes.length })
          const seen = []
          if (faceBoxes.length) seen.push(`rostro x${faceBoxes.length}`)
          if (handBoxes.length) seen.push(`mano x${handBoxes.length}`)
          if (capStable) seen.push(`gorra ${capStable.name}`)
          setClassesSeen(seen.join(', '))
          setDebug(`video ${vw}x${vh} · rostros=${faceBoxes.length} manos=${handBoxes.length}${suppressed ? ` (filtradas=${suppressed})` : ''}${capStable ? ` gorra=${capStable.name} ${Math.round(capStable.conf * 100)}%` : ''} · conf=${avg}%`)

          if (t - lastLogAt > 2000) {
            lastLogAt = t
            setLog((prev) => [{ id: Date.now(), cls: seen.join(' + '), conf: avg }, ...prev].slice(0, 8))
          }
        } else {
          setAccuracyBadge('— %')
          setStats({ faces: 0, hands: 0, cap: null, accuracy: '—', total: 0 })
          setClassesSeen('Sin rostro ni manos en escena. Con gorra: súbela sobre la frente, mira al frente y mejora la luz frontal.')
          if (frames % 30 === 0) setDebug(`video ${vw}x${vh} · buscando…`)
        }
      } finally {
        detectingRef.current = false
      }
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => stopLoop()
  }, [active, cameraError])

  return (
    <div>
      <div className="row g-3 mb-3">
        <div className="col-6 col-md"><div className="card-glass"><div className="stat-label">Rostros</div><div className="stat-value" style={{ color: BOX_COLORS.rostro }}>{stats.faces}</div></div></div>
        <div className="col-6 col-md"><div className="card-glass"><div className="stat-label">Manos</div><div className="stat-value" style={{ color: BOX_COLORS.mano }}>{stats.hands}</div></div></div>
        <div className="col-6 col-md">
          <div className="card-glass"><div className="stat-label">Gorra</div>
            <div className="stat-value" style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
              {stats.cap ? (
                <>
                  <span style={{ width: 18, height: 18, borderRadius: '50%', background: stats.cap.hex, border: '1px solid var(--line)', flexShrink: 0 }}></span>
                  <span style={{ textTransform: 'capitalize' }}>{stats.cap.name}</span>
                </>
              ) : (
                <span style={{ color: 'var(--text-dim)' }}>—</span>
              )}
            </div>
          </div>
        </div>
        <div className="col-6 col-md">
          <div className="card-glass"><div className="stat-label">Atención</div>
            <div className={'stat-value ' + (!attn ? '' : attn.alert ? (attn.alert.level === 'bad' ? 'bad' : 'warn') : 'ok')} style={{ fontSize: 22 }}>
              {!attn ? '—' : attn.alert ? (attn.state === 'sleep' ? 'Somnolencia' : attn.state === 'away' ? 'Distraído' : 'Cansancio') : 'Atento'}
            </div>
          </div>
        </div>
        <div className="col-6 col-md"><div className="card-glass"><div className="stat-label">Confianza promedio</div><div className="stat-value ok">{stats.accuracy}</div></div></div>
        <div className="col-6 col-md"><div className="card-glass"><div className="stat-label">Total objetos</div><div className="stat-value">{stats.total}</div></div></div>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card-glass p-0 overflow-hidden">
            <div className="d-flex justify-content-between align-items-center px-3 py-2" style={{ borderBottom: '1px solid var(--line)' }}>
              <strong style={{ fontSize: 14 }}>Cámara — rostro + manos + gorra</strong>
              <span className={'pill-tag' + (modelStatus === 'Modelos listos' ? ' ok' : ' warn')}>{modelStatus} · {accuracyBadge}</span>
            </div>
            <div className={'cam-wrap' + (fullscreen ? ' fullscreen-active' : '')} ref={camWrapRef}>
              <video ref={videoRef} autoPlay playsInline muted></video>
              <div className="cam-hud">
                {!active && (
                  <div className="cam-empty">
                    <div className="cam-empty-icon"><IcScanner /></div>
                    <div>Activa la cámara para detectar tu rostro y tus manos</div>
                    <button className="btn btn-red btn-sm mt-1" onClick={activateCamera}>Activar cámara</button>
                  </div>
                )}
                {active && cameraError && (
                  <div className="cam-empty">
                    <div className="cam-empty-icon"><IcWarning /></div>
                    <div style={{ maxWidth: 420 }}>{cameraMsg || 'No se pudo acceder a la cámara. Verifica los permisos del navegador.'}</div>
                    <button className="btn btn-outline-soft btn-sm mt-1" onClick={stopCamera}>Volver</button>
                  </div>
                )}
                {active && !cameraError && (
                  <>
                    <div className="cam-badge"><span className="dot"></span> En vivo</div>
                    <div className="cam-accuracy">{accuracyBadge}</div>
                    {attn?.alert && (
                      <div className={'copilot-alert ' + attn.alert.level}><IcWarning style={{ width: 18, height: 18 }} /> {attn.alert.text}</div>
                    )}
                    <div className="cam-controls">
                      <button className="btn btn-outline-soft btn-sm" style={{ pointerEvents: 'auto', background: 'rgba(0,0,0,.55)', color: '#fff' }} onClick={() => setSound((v) => !v)}>Voz: {sound ? 'sí' : 'no'}</button>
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
                      <button className="cam-round-btn" onClick={() => setFullscreen((f) => !f)}><IcExpand /></button>
                      <button className="btn btn-outline-soft btn-sm" style={{ pointerEvents: 'auto' }} onClick={stopCamera}>Detener</button>
                    </div>
                    <div style={{ position: 'absolute', inset: 0 }}>
                      {boxes.map((b) => (
                        <div
                          key={b.id}
                          className="box"
                          style={{
                            left: b.x + '%', top: b.y + '%', width: b.w + '%', height: b.h + '%',
                            borderColor: b.color || BOX_COLORS[b.cls] || '#27c96a',
                          }}
                        >
                          <span style={{ background: b.color || BOX_COLORS[b.cls] || '#27c96a' }}>{b.cls} {b.conf}%</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="px-3 py-2 feature-note">
              <span style={{ color: BOX_COLORS.rostro }}>■</span> rostro <span style={{ color: BOX_COLORS.mano }}>■</span> mano{' '}
              <span style={{ color: stats.cap?.hex || 'var(--text-dim)' }}>■</span> gorra{stats.cap ? ` (${stats.cap.name})` : ''}.
              {modelError && <div className="mt-1" style={{ color: 'var(--amber)' }}>{modelError}</div>}
              {rec.note && <div className="mt-1" style={{ color: 'var(--amber)' }}>{rec.note}</div>}
              {rec.saved && <div className="mt-1" style={{ color: 'var(--green)' }}>{rec.saved}</div>}
              <div className="mt-1" style={{ fontSize: 11.5, opacity: 0.85 }}>debug: {debug}</div>
            </div>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card-glass mb-3">
            <strong style={{ fontSize: 14 }}>Clases detectadas</strong>
            <div className="mt-2" style={{ fontSize: 13, color: 'var(--text-dim)' }}>{classesSeen}</div>
            <div className="feature-note mt-1">Activas: {ENABLED_CLASSES.join(', ')}</div>
          </div>
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Registro de acceso</strong>
            <div className="mt-2" style={{ fontSize: 12.5, maxHeight: 180, overflowY: 'auto' }}>
              {log.length === 0 && <div className="feature-note">Sin detecciones todavía.</div>}
              {log.map((entry) => (
                <div key={entry.id} style={{ padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
                  Detectado: {entry.cls}{' '}
                  <span style={{ color: 'var(--green)', float: 'right' }}>{entry.conf}% confianza</span>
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

// Panel general con dos vistas: la vía (objetos, peatones, semáforos) y el conductor.
export default function PanelGeneral() {
  const [tab, setTab] = useState('via')
  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Copiloto en tiempo real</h1>
          <div className="eyebrow-sub">
            {tab === 'via' ? 'Reconoce peatones, vehículos, semáforos y señales, y te avisa a tiempo.' : 'Cuida al conductor: detecta somnolencia y distracción.'}
          </div>
        </div>
        <div className="seg">
          <button className={tab === 'via' ? 'active' : ''} onClick={() => setTab('via')}>Vía</button>
          <button className={tab === 'conductor' ? 'active' : ''} onClick={() => setTab('conductor')}>Conductor</button>
        </div>
      </div>
      {tab === 'via' ? <RoadCopilot /> : <DriverPanel />}
    </section>
  )
}
