import { useRef, useState } from 'react'
import { procesarImagen } from '../../lib/ia/vision.js'
import { resultadosPython, fmt } from '../../lib/ia/datos.js'
import { PythonBadge } from './Tabs.jsx'

export default function TabVision() {
  const cOrig = useRef(null), cBord = useRef(null)
  const [info, setInfo] = useState(null)
  const py = resultadosPython.opencv

  const cargar = (file) => {
    if (!file) return
    const img = new Image()
    img.onload = () => {
      const r = procesarImagen(img)
      for (const [ref, data] of [[cOrig, r.original], [cBord, r.bordes]]) {
        ref.current.width = r.w; ref.current.height = r.h
        ref.current.getContext('2d').putImageData(data, 0, 0)
      }
      setInfo(r)
      URL.revokeObjectURL(img.src)
    }
    img.src = URL.createObjectURL(file)
  }

  return (
    <div className="row g-3">
      <div className="col-lg-8">
        <div className="card-glass">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div><strong style={{ fontSize: 14 }}>Visión computacional: detección de bordes</strong>
              <div className="feature-note">Sube una foto de la vía o del vehículo: se pasa a grises, se suaviza y se aplica Sobel (como cv2.Canny).</div></div>
            <label className="btn btn-red btn-sm mb-0">Subir imagen<input type="file" accept="image/*" hidden onChange={(e) => cargar(e.target.files?.[0])} /></label>
          </div>
          <div className="row g-2 mt-1">
            <div className="col-6"><canvas ref={cOrig} style={{ width: '100%', borderRadius: 10, background: 'var(--bg-panel-2)', minHeight: 120 }} /><div className="feature-note text-center">Original</div></div>
            <div className="col-6"><canvas ref={cBord} style={{ width: '100%', borderRadius: 10, background: 'var(--bg-panel-2)', minHeight: 120 }} /><div className="feature-note text-center">Bordes (Sobel)</div></div>
          </div>
          {info && (
            <div className="d-flex flex-wrap gap-2 mt-2">
              <span className="pill-tag">Tamaño {info.w}×{info.h}</span>
              <span className="pill-tag warn">Bordes {fmt(info.porcentajeBorde)}%</span>
              <span className="pill-tag">Brillo {fmt(info.brillo, 0)}/255</span>
              <span className="pill-tag" style={{ borderColor: `rgb(${info.colorPromedio})` }}>
                <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 3, background: `rgb(${info.colorPromedio})`, marginRight: 5 }} />color medio rgb({info.colorPromedio.join(',')})
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="col-lg-4 d-flex flex-column gap-3">
        {py && (
          <div className="card-glass">
            <div className="d-flex justify-content-between"><strong style={{ fontSize: 14 }}>OpenCV (Python)</strong><PythonBadge>cv2 {py.version}</PythonBadge></div>
            <div className="list-row"><span>Píxeles de borde</span><b>{py.pixeles_borde}</b></div>
            <div className="list-row"><span>Objetos rojos (HSV)</span><b>{py.objetos_rojos}</b></div>
            <div className="list-row"><span>Líneas de carril (Hough)</span><b>{py.lineas_hough}</b></div>
            <div className="feature-note mt-2">Pipeline: {py.pipeline.join(' → ')}</div>
          </div>
        )}
        <div className="card-glass">
          <strong style={{ fontSize: 14 }}>Visión ya integrada en VIGÍA</strong>
          <div className="feature-note mt-1">Escáner de vehículos (MobileNet + color), verificación biométrica (face-api), vigilancia de somnolencia (68 puntos faciales) y detección de manos (MediaPipe). Son modelos de visión que corren en el navegador.</div>
        </div>
      </div>
    </div>
  )
}
