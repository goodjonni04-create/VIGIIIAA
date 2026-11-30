import { useEffect, useRef, useState } from 'react'
import { describeLoadError } from '../../lib/tf.js'
import { getMobileNet as getModel } from '../../lib/mobilenetModel.js'
import { loadObjectModel } from '../../lib/objects.js'
import { summarizeVehicle, VEHICLE_CATEGORIES } from '../../lib/vehicleMatch.js'
import { estimateVehicleColor } from '../../lib/vehicleColor.js'
import useLocalStorage from '../../hooks/useLocalStorage.js'
import { openCamera, stopStream, describeCameraError } from '../../lib/camera.js'
import { IcImage, IcScanner } from '../Icons.jsx'

// Clases COCO que cuentan como "vehículo" al localizarlo en la foto.
const VEHICLE_COCO = ['car', 'truck', 'bus', 'motorcycle']

// Busca el vehículo más grande de la imagen y devuelve un recorte (canvas).
// Clasificar solo el recorte es mucho más preciso que clasificar la foto entera
// (calle, cielo, personas…). Si el detector no está disponible, se usa la foto completa.
async function cropVehicle(el) {
  const w = el.videoWidth || el.naturalWidth
  const h = el.videoHeight || el.naturalHeight
  const full = document.createElement('canvas')
  full.width = w
  full.height = h
  full.getContext('2d').drawImage(el, 0, 0, w, h)
  try {
    const detector = await Promise.race([
      loadObjectModel(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('detector lento')), 12000)),
    ])
    const dets = detector.detectForVideo(full, performance.now())?.detections || []
    const cars = dets
      .filter((d) => VEHICLE_COCO.includes(d.categories?.[0]?.categoryName) && d.categories[0].score >= 0.4 && d.boundingBox)
      .sort((a, b) => b.boundingBox.width * b.boundingBox.height - a.boundingBox.width * a.boundingBox.height)
    if (!cars.length) return { canvas: full, located: false }
    const bb = cars[0].boundingBox
    const pad = 0.06
    const x = Math.max(0, bb.originX - bb.width * pad)
    const y = Math.max(0, bb.originY - bb.height * pad)
    const cw = Math.min(w - x, bb.width * (1 + pad * 2))
    const ch = Math.min(h - y, bb.height * (1 + pad * 2))
    const crop = document.createElement('canvas')
    crop.width = Math.round(cw)
    crop.height = Math.round(ch)
    crop.getContext('2d').drawImage(full, x, y, cw, ch, 0, 0, crop.width, crop.height)
    return { canvas: crop, located: true, kind: cars[0].categories[0].categoryName }
  } catch (e) {
    console.warn('[VIGÍA] No se pudo localizar el vehículo, se analiza la foto completa:', e)
    return { canvas: full, located: false }
  }
}

// Reduce la imagen a una miniatura liviana antes de guardarla en localStorage.
function toThumbnail(source, maxSize = 220) {
  const canvas = document.createElement('canvas')
  const w = source.videoWidth || source.naturalWidth
  const h = source.videoHeight || source.naturalHeight
  const scale = Math.min(1, maxSize / Math.max(w, h))
  canvas.width = w * scale
  canvas.height = h * scale
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.75)
}

export default function Scanner() {
  const imgRef = useRef(null)
  const videoRef = useRef(null)
  const fileInputRef = useRef(null)

  const [, setVehiculos] = useLocalStorage('ds_vehiculos', [])

  const [modelTag, setModelTag] = useState('Cargando modelo…')
  const [loadError, setLoadError] = useState('')
  const [imageUrl, setImageUrl] = useState(null)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [predictions, setPredictions] = useState([])
  const [suggestedCategory, setSuggestedCategory] = useState(null)
  const [summary, setSummary] = useState(null)
  const [color, setColor] = useState('')
  const [located, setLocated] = useState(false)
  const [chosenCategory, setChosenCategory] = useState('')

  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const streamRef = useRef(null)

  const [nombre, setNombre] = useState('')
  const [placa, setPlaca] = useState('')
  const [savedMsg, setSavedMsg] = useState('')

  const [loadTry, setLoadTry] = useState(0)
  useEffect(() => {
    let cancelled = false
    setModelTag('Cargando modelo…')
    setLoadError('')
    getModel()
      .then(() => { if (!cancelled) setModelTag('Modelo listo') })
      .catch((e) => {
        if (cancelled) return
        console.error('[VIGÍA] Falló la carga de MobileNet:', e)
        setModelTag('Error al cargar el modelo')
        setLoadError(describeLoadError(e))
      })
    return () => { cancelled = true }
  }, [loadTry])

  function resetResult() {
    setPredictions([])
    setSuggestedCategory(null)
    setSummary(null)
    setColor('')
    setLocated(false)
    setChosenCategory('')
    setSavedMsg('')
  }

  function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) return
    stopCamera()
    resetResult()
    setImgLoaded(false)
    setImageUrl(URL.createObjectURL(file))
  }

  // Antes el stream se asignaba al <video> ANTES de que existiera (solo se dibuja
  // cuando cameraOn es true): daba error, y la cámara quedaba encendida y bloqueada
  // para los demás paneles. Ahora: 1) se abre la cámara, 2) se muestra el <video>,
  // 3) el efecto de abajo conecta el stream al <video> ya montado.
  async function activateCamera() {
    resetResult()
    setImageUrl(null)
    setCameraError('')
    stopCamera()
    try {
      streamRef.current = await openCamera({ width: 640, height: 480, facingMode: { ideal: 'environment' } })
      setCameraOn(true)
    } catch (e) {
      console.error('[VIGÍA] Escáner: no se pudo abrir la cámara:', e)
      setCameraError(describeCameraError(e))
    }
  }

  function stopCamera() {
    stopStream(streamRef.current)
    streamRef.current = null
    setCameraOn(false)
  }

  useEffect(() => {
    const video = videoRef.current
    if (!cameraOn || !video || !streamRef.current) return
    video.srcObject = streamRef.current
    video.play().catch(() => {})
  }, [cameraOn])

  // Al salir del panel la cámara se suelta (si no, otros paneles no pueden usarla).
  useEffect(() => () => { stopStream(streamRef.current); streamRef.current = null }, [])

  async function classifyElement(el) {
    setBusy(true)
    setLoadError('')
    try {
      const model = await getModel()
      const { canvas, located: found } = await cropVehicle(el)
      const results = await model.classify(canvas, 8)
      setPredictions(results)
      setLocated(found)
      const sum = summarizeVehicle(results)
      setSummary(sum)
      setColor(found ? estimateVehicleColor(canvas) : '')
      if (sum.isVehicle && sum.category) {
        setSuggestedCategory(sum.category)
        setChosenCategory(sum.category)
      } else {
        setSuggestedCategory(null)
        setChosenCategory(VEHICLE_CATEGORIES[0])
      }
    } catch (e) {
      console.error('[VIGÍA] Falló la clasificación:', e)
      setLoadError(describeLoadError(e))
    } finally {
      setBusy(false)
    }
  }

  function analizarFoto() {
    if (imgRef.current) classifyElement(imgRef.current)
  }

  function analizarCamara() {
    if (videoRef.current) classifyElement(videoRef.current)
  }

  function guardarVehiculo() {
    const foto = imageUrl && imgRef.current ? toThumbnail(imgRef.current) : cameraOn && videoRef.current ? toThumbnail(videoRef.current) : null
    setVehiculos((prev) => [
      ...prev,
      {
        nombre: nombre.trim() || 'Mi vehículo',
        placa: placa.trim().toUpperCase(),
        categoria: chosenCategory || suggestedCategory || VEHICLE_CATEGORIES[0],
        color: color.trim(),
        foto,
        fecha: new Date().toLocaleDateString('es-PE'),
      },
    ])
    setSavedMsg('Vehículo guardado en "Mis vehículos".')
    setNombre('')
    setPlaca('')
  }

  const topPrediction = predictions[0]

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Escáner de vehículos</h1>
          <div className="eyebrow-sub">Sube una foto de tu auto (o actívalo en vivo). El sistema sugiere el tipo de vehículo — tú decides si guardarlo así.</div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-6">
          <div className="card-glass">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <strong style={{ fontSize: 14 }}>Imagen</strong>
              <span className={'pill-tag' + (loadError ? ' bad' : '')}>{modelTag}</span>
            </div>

            {loadError && (
              <div className="feature-note mb-2" style={{ color: 'var(--red)' }}>
                {loadError}{' '}
                <a style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setLoadTry((n) => n + 1)}>Reintentar</a>
              </div>
            )}

            {!cameraOn ? (
              <label style={{ display: 'block', cursor: 'pointer' }}>
                <div className="text-center py-5" style={{ background: 'var(--bg-panel-2)', borderRadius: 10, border: '1px dashed var(--line)' }}>
                  {imageUrl ? (
                    <img ref={imgRef} src={imageUrl} alt="" onLoad={() => setImgLoaded(true)} style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 8 }} />
                  ) : (
                    <>
                      <IcImage className="ic-svg" style={{ width: 34, height: 34 }} />
                      <div className="mt-2" style={{ color: 'var(--text-dim)', fontSize: 14 }}>
                        Toca para elegir una foto del auto<br />o arrástrala aquí
                      </div>
                    </>
                  )}
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleFile(e.target.files?.[0])} />
              </label>
            ) : (
              <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', background: '#000' }}>
                <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', maxHeight: 260, objectFit: 'cover' }} />
              </div>
            )}

            <div className="d-flex flex-wrap gap-2 mt-3">
              {!cameraOn && (
                <button className="btn btn-red btn-sm" onClick={() => fileInputRef.current?.click()}>Subir foto</button>
              )}
              {!cameraOn && imageUrl && (
                <button className="btn btn-outline-soft btn-sm" disabled={!imgLoaded || busy} onClick={analizarFoto}>
                  {busy ? 'Analizando…' : 'Analizar foto'}
                </button>
              )}
              {!cameraOn ? (
                <button className="btn btn-outline-soft btn-sm" onClick={activateCamera}>Activar en vivo</button>
              ) : (
                <>
                  <button className="btn btn-outline-soft btn-sm" disabled={busy} onClick={analizarCamara}>
                    {busy ? 'Analizando…' : 'Analizar cuadro actual'}
                  </button>
                  <button className="btn btn-outline-soft btn-sm" onClick={stopCamera}>Detener cámara</button>
                </>
              )}
            </div>
            {cameraError && <div className="feature-note mt-2" style={{ color: 'var(--red)' }}>{cameraError}</div>}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Resultado y guardado</strong>
            {predictions.length === 0 ? (
              <div className="empty-state">
                <IcScanner className="ic-svg" style={{ width: 22, height: 22, opacity: .5 }} />
                <div className="mt-2">Sube o captura una foto y analízala para ver una sugerencia.</div>
              </div>
            ) : (
              <div className="mt-2">
                {summary && !summary.isVehicle ? (
                  <div className="feature-note" style={{ color: 'var(--amber)' }}>
                    No parece haber un vehículo en la imagen (lo más parecido: {topPrediction.className.split(',')[0]}, {Math.round(topPrediction.probability * 100)}%). Prueba con otra foto donde se vea el auto completo.
                  </div>
                ) : (
                  <div className="feature-note">
                    Vehículo {located ? 'localizado en la foto' : 'analizado (foto completa)'} · tipo más probable:{' '}
                    <strong style={{ color: 'var(--text)' }}>{summary?.category}</strong> ({Math.round((summary?.categoryScore || 0) * 100)}%)
                  </div>
                )}
                <div className="feature-note mt-1">Otras coincidencias: {predictions.slice(0, 3).map((p) => `${p.className.split(',')[0]} ${Math.round(p.probability * 100)}%`).join(' · ')}</div>

                <div className="mt-3">
                  <label className="form-label">Tipo de vehículo {suggestedCategory ? '(sugerido por IA, editable)' : '(elige uno)'}</label>
                  <select className="form-select form-select-sm" value={chosenCategory} onChange={(e) => setChosenCategory(e.target.value)}>
                    {VEHICLE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="mt-2">
                  <label className="form-label">Color {color ? '(estimado, editable)' : '(opcional)'}</label>
                  <input className="form-control form-control-sm" value={color} onChange={(e) => setColor(e.target.value)} placeholder="Gris plata" />
                </div>

                <div className="mt-2">
                  <label className="form-label">Nombre / marca y modelo</label>
                  <input className="form-control form-control-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Toyota Corolla 2021" />
                </div>
                <div className="mt-2">
                  <label className="form-label">Placa (opcional)</label>
                  <input className="form-control form-control-sm" value={placa} onChange={(e) => setPlaca(e.target.value)} placeholder="ABC-123" />
                </div>

                <button className="btn btn-red btn-sm mt-3" onClick={guardarVehiculo}>Guardar en Mis vehículos</button>
                {savedMsg && <div className="feature-note mt-2" style={{ color: 'var(--green)' }}>{savedMsg}</div>}

                <div className="feature-note mt-3">
                  El modelo reconoce el <strong>tipo</strong> de vehículo (sedán, SUV, pickup…), no la marca ni el modelo exacto —
                  por eso puedes corregir la sugerencia antes de guardar.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
