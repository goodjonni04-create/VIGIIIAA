import {
  IcGrid, IcScanner, IcFace, IcWrench, IcDoc, IcChecklist,
  IcTrophy, IcWarning, IcUser, IcCar, IcReceipt, IcBell, IcChart, IcBrain,
} from './Icons.jsx'

export const NAV_SECTIONS = {
  cliente: [
    {
      label: 'General',
      items: [
        { view: 'panel', label: 'Panel general', Icon: IcGrid },
        { view: 'scanner', label: 'Escáner de vehículos', Icon: IcScanner },
        { view: 'face', label: 'Verificar identidad (DNI)', Icon: IcFace },
      ],
    },
    {
      label: 'Mantenimiento',
      items: [
        { view: 'agenda', label: 'Agenda de servicios', Icon: IcWrench },
        { view: 'docs', label: 'Documentos y vencimientos', Icon: IcDoc },
        { view: 'checklist', label: 'Checklist de viaje', Icon: IcChecklist },
      ],
    },
    {
      label: 'Conducción',
      items: [
        { view: 'score', label: 'Score del conductor', Icon: IcTrophy },
        { view: 'sos', label: 'Emergencias', Icon: IcWarning },
      ],
    },
    {
      label: 'Mi cuenta',
      items: [
        { view: 'perfil', label: 'Mi perfil', Icon: IcUser },
        { view: 'vehiculos', label: 'Mis vehículos', Icon: IcCar },
        { view: 'garantias', label: 'Garantías y comprobantes', Icon: IcReceipt },
        { view: 'alertas', label: 'Preferencias de alerta', Icon: IcBell },
      ],
    },
  ],
  empleado: [
    {
      label: 'General',
      items: [
        { view: 'op-panel', label: 'Panel de control operativo', Icon: IcGrid },
        { view: 'inspeccion-ia', label: 'Escáner e inspección IA', Icon: IcScanner },
        { view: 'verif-biometrica', label: 'Verificación biométrica', Icon: IcFace },
      ],
    },
    {
      label: 'Mantenimiento de flota',
      items: [
        { view: 'checklist-tecnico', label: 'Checklist técnico avanzado', Icon: IcChecklist },
        { view: 'piezas', label: 'Piezas y repuestos', Icon: IcWrench },
        { view: 'programacion', label: 'Programación de servicios', Icon: IcDoc },
      ],
    },
    {
      label: 'Supervisión y seguridad',
      items: [
        { view: 'clientes', label: 'Clientes registrados', Icon: IcUser },
        { view: 'monitoreo-conductores', label: 'Monitoreo de conductores', Icon: IcTrophy },
        { view: 'alertas-riesgo', label: 'Alertas y nivel de riesgo', Icon: IcWarning },
      ],
    },
    {
      label: 'Analítica e IA',
      items: [
        { view: 'ia-indicadores', label: 'Indicadores de la empresa', Icon: IcChart },
        { view: 'ia-laboratorio', label: 'Laboratorio de IA', Icon: IcBrain },
        { view: 'ia-recomendaciones', label: 'Recomendaciones IA (árbol)', Icon: IcBrain },
      ],
    },
  ],
}

// Un cliente debe verificar su DNI antes de usar los servicios. Mientras tanto
// solo puede abrir estas vistas (los empleados no tienen este requisito por ahora).
export const VISTAS_SIN_DNI = ['face', 'perfil']
export const requiereDni = (user) => user?.rol === 'cliente' && !user?.dniVerificado
export const vistaBloqueada = (user, v) => requiereDni(user) && !VISTAS_SIN_DNI.includes(v)

// Bottom mobile nav only shows the first four + a "Más" trigger, same as the original markup
export const BOTTOM_NAV_ITEMS = {
  cliente: [
    { view: 'panel', label: 'Panel', Icon: IcGrid },
    { view: 'scanner', label: 'Escáner', Icon: IcScanner },
    { view: 'face', label: 'Identidad', Icon: IcFace },
    { view: 'agenda', label: 'Agenda', Icon: IcWrench },
  ],
  empleado: [
    { view: 'op-panel', label: 'Panel', Icon: IcGrid },
    { view: 'inspeccion-ia', label: 'Inspección', Icon: IcScanner },
    { view: 'checklist-tecnico', label: 'Checklist', Icon: IcChecklist },
    { view: 'piezas', label: 'Piezas', Icon: IcWrench },
  ],
}
