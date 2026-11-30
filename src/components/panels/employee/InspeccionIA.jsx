import { useState, useRef } from 'react'
import { describeLoadError } from '../../../lib/tf.js'
import { getMobileNet as getModel } from '../../../lib/mobilenetModel.js'
import useLocalStorage from '../../../hooks/useLocalStorage.js'
import { IcImage } from '../../Icons.jsx'
const VEHICULOS_DEMO = ['FLT-101 · Hyundai H1', 'FLT-102 · Toyota Hilux', 'FLT-103 · Kia Sportage', 'FLT-104 · Nissan Sentra']
const COMPONENTES = ['Llanta', 'Motor', 'Faro', 'Carrocería', 'Parabrisas', 'Panel de sensores', 'Otro']
const URGENCIAS = ['Aprobado', 'Requiere mantenimiento', 'Crítico']

export default function InspeccionIA() {
  const imgRef = useRef(null)
  const [inspecciones, setInspecciones] = useLocalStorage('ds_inspecciones', [])
  const [, setProgramacion] = useLocalStorage('ds_programacion', [])

  const [vehiculo, setVehiculo] = useState(VEHICULOS_DEMO[0])
  const [componente, setComponente] = useState(COMPONENTES[0])
  const [imageUrl, setImageUrl] = useState(null)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null) // { clase, confianza }
  const [urgencia, setUrgencia] = useState('Aprobado')

  function handleFile(file) {
    if (!file || !file.type.startsWith('image/')) return
    setResult(null)
    setImgLoaded(false)
    setError('')
    setImageUrl(URL.createObjectURL(file))
  }

  async function analizar() {
    if (!imgRef.current) return
    setBusy(true)
    setError('')
    try {
      const model = await getModel()
      const preds = await model.classify(imgRef.current, 3)
      const top = preds[0]
      if (top) {
        setResult({ clase: top.className.split(',')[0], confianza: Math.round(top.probability * 100) })
        setUrgencia(top.probability < 0.4 ? 'Crítico' : top.probability < 0.7 ? 'Requiere mantenimiento' : 'Aprobado')
      }
    } catch (e) {
      console.error('[VIGÍA] Falló la inspección IA:', e)
      setError(describeLoadError(e))
    } finally {
      setBusy(false)
    }
  }

  function guardar() {
    if (!result) return
    setInspecciones([
      ...inspecciones,
      {
        vehiculo, componente, clase: result.clase, confianza: result.confianza, urgencia,
        fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
      },
    ])
    setResult(null)
    setImageUrl(null)
  }

  const sorted = [...inspecciones].reverse()

  function generarOrden(i) {
    setProgramacion((prev) => [
      ...prev,
      { taller: 'Por asignar', tipo: `${i.componente} — ${i.vehiculo}`, fecha: '', nota: `Orden generada desde inspección IA (${i.clase}, ${i.confianza}%)` },
    ])
    alert('Orden de servicio generada. Complétala en "Programación de servicios".')
  }

  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Escáner e inspección IA</h1>
          <div className="eyebrow-sub">Sube una foto de una pieza o zona del vehículo y MobileNet sugiere su clase y confianza.</div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-5">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Revisión de unidad</strong>
            <div className="mt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label">Vehículo</label>
                <select className="form-select form-select-sm" value={vehiculo} onChange={(e) => setVehiculo(e.target.value)}>
                  {VEHICULOS_DEMO.map((v) => <option key={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Componente a analizar</label>
                <select className="form-select form-select-sm" value={componente} onChange={(e) => setComponente(e.target.value)}>
                  {COMPONENTES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>

              <label className="dropzone-input" style={{ display: 'block' }}>
                <div className="card-glass text-center py-4" style={{ cursor: 'pointer' }}>
                  {imageUrl ? (
                    <img ref={imgRef} src={imageUrl} alt="" onLoad={() => setImgLoaded(true)} style={{ maxWidth: '100%', maxHeight: 160, borderRadius: 8 }} />
                  ) : (
                    <>
                      <IcImage className="ic-svg" style={{ width: 30, height: 30 }} />
                      <div className="mt-2" style={{ color: 'var(--text-dim)', fontSize: 13.5 }}>Toca para elegir una foto del componente</div>
                    </>
                  )}
                </div>
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleFile(e.target.files?.[0])} />
              </label>

              {error && <div className="feature-note" style={{ color: 'var(--red)' }}>{error}</div>}

              <button className="btn btn-red btn-sm" disabled={!imageUrl || !imgLoaded || busy} onClick={analizar}>
                {busy ? 'Analizando…' : 'Analizar estado con IA'}
              </button>

              {result && (
                <div className="card-glass" style={{ background: 'var(--bg-panel-2)' }}>
                  <div className="d-flex justify-content-between">
                    <strong style={{ fontSize: 13.5 }}>{result.clase}</strong>
                    <span className="pill-tag">{result.confianza}%</span>
                  </div>
                  <div className="mt-2">
                    <label className="form-label">Nivel de urgencia (ajustable)</label>
                    <select className="form-select form-select-sm" value={urgencia} onChange={(e) => setUrgencia(e.target.value)}>
                      {URGENCIAS.map((u) => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                  <button className="btn btn-red btn-sm mt-2" onClick={guardar}>Guardar inspección en el historial</button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="card-glass">
            <strong style={{ fontSize: 14 }}>Historial de inspección del vehículo</strong>
            <div className="mt-2" style={{ maxHeight: 460, overflowY: 'auto' }}>
              {sorted.length === 0 && <div className="empty-state">Aún no hay inspecciones registradas.</div>}
              {sorted.map((i, idx) => {
                const tag = i.urgencia === 'Crítico' ? 'bad' : i.urgencia === 'Requiere mantenimiento' ? 'warn' : 'ok'
                return (
                  <div className="list-row" key={idx}>
                    <div>
                      <div className="fw-semibold" style={{ fontSize: 13.5 }}>{i.vehiculo} — {i.componente}</div>
                      <div className="feature-note">{i.fecha} · clase: {i.clase} ({i.confianza}%)</div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className={'pill-tag ' + tag}>{i.urgencia}</span>
                      {i.urgencia === 'Crítico' && <button className="btn btn-outline-soft btn-sm" onClick={() => generarOrden(i)}>Generar orden de servicio</button>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
