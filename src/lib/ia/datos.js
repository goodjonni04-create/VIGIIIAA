// Datos de la empresa para la analítica: dataset de la flota (generado con
// pandas en python/vigia_ia.py) + datos REALES que ya guarda la app.
import csvConductores from '../../data/conductores_flota.csv?raw'
import csvMensual from '../../data/alertas_mensuales.csv?raw'
import resultadosPython from '../../data/resultados_python.json'
import { getUsers, readUserData } from '../auth.js'

function parseCsv(texto) {
  const [cab, ...filas] = texto.trim().split(/\r?\n/)
  const cols = cab.split(',')
  return filas.map((l) => {
    const v = l.split(',')
    return Object.fromEntries(cols.map((c, i) => [c, v[i] !== '' && !isNaN(Number(v[i])) ? Number(v[i]) : v[i]]))
  })
}

export const conductoresBase = parseCsv(csvConductores)
export const mensualBase = parseCsv(csvMensual)
export { resultadosPython }

export const VARIABLES = {
  score: 'Score de conducción',
  km_mes: 'Kilómetros por mes',
  horas_conduccion: 'Horas de conducción',
  frenados_bruscos: 'Frenados bruscos',
  excesos_velocidad: 'Excesos de velocidad',
  alertas_somnolencia: 'Alertas de somnolencia',
  alertas_distraccion: 'Alertas de distracción',
}

const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]') } catch { return [] } }

// Datos reales registrados en este dispositivo por empleados y clientes.
export function datosReales() {
  const clientes = getUsers().filter((u) => u.rol === 'cliente')
  return {
    scores: leer('ds_driver_scores'),               // evaluaciones de conductores (panel Monitoreo)
    faceLog: leer('ds_face_log'),                   // accesos biométricos
    inspecciones: leer('ds_inspecciones'),          // inspecciones con IA
    piezas: leer('ds_piezas'),
    clientes: clientes.length,
    vehiculos: clientes.reduce((s, u) => s + readUserData(u.id, 'ds_vehiculos').length, 0),
    checklists: clientes.reduce((s, u) => s + readUserData(u.id, 'ds_checklist_history').length, 0),
  }
}

export const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? '—' : Number(v).toLocaleString('es-PE', { maximumFractionDigits: d, minimumFractionDigits: 0 }))
export const SEGMENTOS = ['Seguros', 'Atención', 'Críticos']
export const COLOR_SEG = { Seguros: 'var(--green)', Atención: 'var(--amber)', Críticos: 'var(--red)' }
