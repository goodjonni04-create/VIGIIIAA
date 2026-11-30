import { useState } from 'react'
import Tabs from '../../ia/Tabs.jsx'
import TabEstadistica from '../../ia/TabEstadistica.jsx'
import TabRegresion from '../../ia/TabRegresion.jsx'
import TabSegmentacion from '../../ia/TabSegmentacion.jsx'
import TabRed from '../../ia/TabRed.jsx'
import TabVision from '../../ia/TabVision.jsx'
import TabNumpy from '../../ia/TabNumpy.jsx'

export const IA_TABS = [
  { id: 'estadistica', label: 'Estadística' },
  { id: 'regresion', label: 'Regresión lineal' },
  { id: 'segmentacion', label: 'Segmentación' },
  { id: 'red', label: 'Red neuronal' },
  { id: 'vision', label: 'Visión (OpenCV)' },
  { id: 'numpy', label: 'NumPy / Matrices' },
]
const VISTAS = { estadistica: TabEstadistica, regresion: TabRegresion, segmentacion: TabSegmentacion, red: TabRed, vision: TabVision, numpy: TabNumpy }

export default function LaboratorioIA() {
  const [tab, setTab] = useState(() => {
    const t = localStorage.getItem('ds_ia_tab')
    localStorage.removeItem('ds_ia_tab')
    return VISTAS[t] ? t : 'estadistica'
  })
  const Vista = VISTAS[tab]
  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Laboratorio de IA</h1>
          <div className="eyebrow-sub">Estadística, regresión lineal, aprendizaje no supervisado, red neuronal, visión y álgebra lineal aplicados a la flota de VIGÍA</div>
        </div>
      </div>
      <Tabs tabs={IA_TABS} value={tab} onChange={setTab} />
      <Vista />
    </section>
  )
}
