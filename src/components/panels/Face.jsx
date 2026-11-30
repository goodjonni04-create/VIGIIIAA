import { useEffect, useRef, useState } from 'react'
import { loadFaceModels, getFaceDescriptor, euclideanDistance, matchScore, MATCH_THRESHOLD } from '../../lib/faceapi.js'
import { analyzeDni } from '../../lib/dni.js'
import { updateUser } from '../../lib/auth.js'
import useLocalStorage from '../../hooks/useLocalStorage.js'
import { IcImage } from '../Icons.jsx'
import { openCamera, stopStream, describeCameraError } from '../../lib/camera.js'

const R = 100
const CIRC = 2 * Math.PI * R
const HITS_NEEDED = 8
// La foto impresa del DNI es pequeña y suele ser más antigua que tu rostro de hoy,
// así que se tolera un poco más de distancia que entre dos fotos de cámara.
const DNI_MATCH_THRESHOLD = Math.max(MATCH_THRESHOLD, 0.55)

export default function Face({ user, onUserChange, onNavigate }) {
  const dniImgRef = useRef(null)
  const videoRef = useRef(null)
  const rafRef = useRef(null)
  const hitsRef = useRef(0)
  const dniDescriptorRef = useRef(null)
  const matchedRef = useRef(false)
  const camOnRef = useRef(false)
  const streamRef = useRef(null)

  const [, pushLog] = useLocalStorage('ds_face_log', [])

  const [modelsReady, setModelsReady] = useState(false)
  const [modelError, setModelError] = useState('')

  const [dniUrl, setDniUrl] = useState(null)
  const [dniImgLoaded, setDniImgLoaded] = useState(false)
  const [dniStatus, setDniStatus] = useState('')
  const [dniReport, setDniReport] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [conf, setConf] = useState(0)
  const [matched, setMatched] = useState(false)
  const [statusText, setStatusText] = useState('Sube tu DNI para comenzar')

  useEffect(() => {
    loadFaceModels().then(() => setModelsReady(true)).catch((e) => {
      console.error('[VIGÍA] Falló la carga de face-api:', e)
      setModelError('No se pudo cargar el modelo de reconocimiento facial.')
    })
    return () => {
      camOnRef.current = false
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      stopStream(streamRef.current) // suelta la cámara al salir del panel
      streamRef.current = null
    }
  }, [])

  async function handleDniFile(file) {
    if (!file || !file.type.startsWith('image/')) return
    dniDescriptorRef.current = null
    setDniReport(null)
    setDniStatus('')
    setStatusText('Sube tu DNI para comenzar')
    setDniImgLoaded(false)
    setDniUrl(URL.createObjectURL(file))
  }

  // Al cargar la imagen: 1) ¿es un DNI? (texto + forma)  2) rostro del documento.
  async function onDniImgLoad() {
    setDniImgLoaded(true)
    if (!dniImgRef.current) return
    setAnalyzing(true)
    try {
      const report = await analyzeDni(dniImgRef.current, { dniEsperado: user?.dni || '' })
      setDniReport(report)
      if (report.verdict === 'no') {
        setDniStatus(report.faceFound
          ? 'No parece un DNI. Sube una foto del documento completo, bien iluminada y sin reflejos.'
          : 'No se detectó un rostro en la imagen. Sube una foto del DNI donde se vea tu foto.')
        return
      }
      aceptarDni(report)
    } catch (e) {
      console.error('[VIGÍA] Falló el análisis del DNI:', e)
      setDniStatus('No se pudo analizar la imagen. Inténtalo con otra foto.')
    } finally {
      setAnalyzing(false)
    }
  }

  function aceptarDni(report) {
    dniDescriptorRef.current = report.descriptor
    // El número se compara contra TODOS los grupos de 8 dígitos leídos (no solo el
    // primero): el DNI trae fechas y otros códigos que el OCR puede confundir.
    const cmp = report.comparacion
    setDniStatus(
      cmp === 'exacto' ? 'Rostro del DNI capturado y el número coincide con el de tu cuenta. Ahora activa la cámara para verificar.'
      : cmp === 'parecido' ? 'Rostro del DNI capturado. El número leído es casi idéntico al de tu cuenta (posible error de lectura). Ahora activa la cámara.'
      : cmp === 'no' ? `Rostro del DNI capturado. No pudimos confirmar el número de tu cuenta (${user?.dni}) en la foto: suele ser un error de lectura, puedes continuar con la cámara.`
      : 'Rostro del DNI capturado. Ahora activa la cámara para verificar.')
    setStatusText('Centra tu rostro dentro del círculo')
  }

  async function activateCamera() {
    if (!dniDescriptorRef.current) {
      setStatusText('Primero sube una foto de tu DNI')
      return
    }
    try {
      setCameraError('')
      const stream = await openCamera({ facingMode: 'user' })
      if (!videoRef.current) { stopStream(stream); return }
      streamRef.current = stream
      videoRef.current.srcObject = stream
      await videoRef.current.play().catch(() => {})
      setCameraOn(true)
      camOnRef.current = true
      hitsRef.current = 0
      matchedRef.current = false
      loop()
    } catch (e) {
      console.error('[VIGÍA] Verificación: no se pudo abrir la cámara:', e)
      setCameraError(describeCameraError(e))
    }
  }

  function stopCamera() {
    stopStream(streamRef.current)
    streamRef.current = null
    setCameraOn(false)
    camOnRef.current = false
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
  }

  function logResult(ok, confidence) {
    pushLog((prev) => [
      ...prev,
      { nombre: user?.nombre || 'Verificación de identidad', usuarioId: user?.id, ok, confianza: confidence, metodo: 'DNI vs. rostro', fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }) },
    ])
  }

  async function loop() {
    const video = videoRef.current
    if (!video || !camOnRef.current || matchedRef.current) return
    // Al activar la cámara el video tarda un instante en tener tamaño; antes el
    // bucle se cortaba aquí y nunca detectaba el rostro. Ahora espera y reintenta.
    if (!video.videoWidth || video.readyState < 2) { rafRef.current = requestAnimationFrame(loop); return }
    try {
      const liveDescriptor = await getFaceDescriptor(video)
      if (liveDescriptor && dniDescriptorRef.current) {
        const distance = euclideanDistance(liveDescriptor, dniDescriptorRef.current)
        const pct = matchScore(distance)
        setConf(pct)
        if (distance < DNI_MATCH_THRESHOLD) {
          hitsRef.current++
          setStatusText('Coincidencia detectada, confirmando…')
          if (hitsRef.current >= HITS_NEEDED) {
            setMatched(true)
            matchedRef.current = true
            setStatusText('Identidad verificada')
            logResult(true, pct)
            if (user) {
              const updated = await updateUser(user.id, { dniVerificado: true, dniVerificadoEn: new Date().toISOString() })
              if (updated && onUserChange) onUserChange(updated)
            }
            return
          }
        } else {
          hitsRef.current = Math.max(0, hitsRef.current - 1)
          setStatusText('Rostro detectado, pero no coincide con el DNI todavía…')
        }
      } else {
        setStatusText(liveDescriptor ? 'Procesando la foto del DNI…' : 'No veo tu rostro: acércate y busca buena luz')
      }
    } catch { /* frame perdido */ }
    rafRef.current = requestAnimationFrame(loop)
  }

  function reintentar() {
    setMatched(false)
    matchedRef.current = false
    setConf(0)
    hitsRef.current = 0
    if (cameraOn) loop()
  }

  const ringColor = matched ? '#27c96a' : conf > 60 ? '#27c96a' : '#e8a33d'
  const ringLen = CIRC * (conf / 100)

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Verificar identidad (DNI)</h1>
          <div className="eyebrow-sub">Sube una foto de tu DNI y confirmamos que tu rostro coincide, en vivo.</div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>1. Foto del DNI</strong>
            <label style={{ display: 'block', cursor: 'pointer', marginTop: 10 }}>
              <div className="text-center py-4" style={{ background: 'var(--bg-panel-2)', borderRadius: 10, border: '1px dashed var(--line)' }}>
                {dniUrl ? (
                  <img ref={dniImgRef} src={dniUrl} alt="" onLoad={onDniImgLoad} style={{ maxWidth: '100%', maxHeight: 160, borderRadius: 8 }} />
                ) : (
                  <>
                    <IcImage className="ic-svg" style={{ width: 28, height: 28 }} />
                    <div className="mt-2" style={{ color: 'var(--text-dim)', fontSize: 13.5 }}>Sube una foto de tu DNI (donde se vea tu rostro)</div>
                  </>
                )}
              </div>
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleDniFile(e.target.files?.[0])} />
            </label>
            {modelError && <div className="feature-note mt-2" style={{ color: 'var(--red)' }}>{modelError}</div>}
            {analyzing && <div className="feature-note mt-2">Analizando el documento (texto y rostro)… la primera vez puede tardar unos segundos.</div>}
            {dniReport && !analyzing && (
              <div className="mt-2">
                <span className={'pill-tag ' + (dniReport.verdict === 'dni' ? 'ok' : dniReport.verdict === 'probable' ? 'warn' : 'bad')}>
                  {dniReport.verdict === 'dni' ? 'Documento reconocido: DNI' : dniReport.verdict === 'probable' ? 'Probable DNI' : 'No parece un DNI'}
                </span>
                <div className="mt-2">
                  {dniReport.reasons.map((r, i) => <div className="dni-check" key={i}>• {r}</div>)}
                </div>
                {dniReport.verdict === 'no' && dniReport.descriptor && (
                  <button className="btn btn-outline-soft btn-sm mt-2" onClick={() => aceptarDni(dniReport)}>Es mi DNI, usar igualmente</button>
                )}
              </div>
            )}
            {dniStatus && <div className="feature-note mt-2">{dniStatus}</div>}
          </div>
        </div>

        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>2. Verificación en vivo</strong>
            <div className="face-stage mt-2">
              <div className={'face-ring-wrap' + (matched ? ' face-glow-complete' : '')}>
                <svg className="ring-svg" viewBox="0 0 220 220">
                  <circle className="track" cx="110" cy="110" r={R}></circle>
                  <circle className="progress" cx="110" cy="110" r={R} style={{ stroke: ringColor }} strokeDasharray={`${ringLen} ${CIRC}`}></circle>
                </svg>
                <div className="face-video-mask">
                  <video ref={videoRef} autoPlay playsInline muted></video>
                  {!cameraOn && (
                    <div className="placeholder">
                      {cameraError ? 'Cámara no disponible' : 'Activa la cámara para comenzar la verificación'}
                    </div>
                  )}
                </div>
              </div>
              <div className="face-pct">{Math.round(conf)}% de coincidencia</div>
              <div className={'face-status-pill' + (matched ? ' good' : '')}>{statusText}</div>
              <div className="d-flex gap-2 flex-wrap justify-content-center">
                {!cameraOn ? (
                  <button className="btn btn-red btn-sm" onClick={activateCamera} disabled={!modelsReady}>Activar cámara</button>
                ) : (
                  <>
                    {matched && <button className="btn btn-outline-soft btn-sm" onClick={reintentar}>Verificar de nuevo</button>}
                    <button className="btn btn-outline-soft btn-sm" onClick={stopCamera}>Detener cámara</button>
                  </>
                )}
              </div>
              {cameraError && <div className="feature-note text-center" style={{ maxWidth: 420, color: 'var(--red)' }}>{cameraError}</div>}
              {matched && user?.rol === 'cliente' && onNavigate && (
                <button className="btn btn-red btn-sm" onClick={() => { stopCamera(); onNavigate('panel') }}>Continuar al panel</button>
              )}
              <div className="feature-note text-center" style={{ maxWidth: 380 }}>
                El borde se rellena de verde según la confianza de coincidencia entre tu rostro en vivo y la foto de tu DNI. Al confirmar, el círculo queda completamente verde.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
