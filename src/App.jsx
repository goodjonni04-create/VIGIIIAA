import { Fragment, useEffect, useState } from 'react'
import BlobField from './components/BlobField.jsx'
import WaveBackground from './components/WaveBackground.jsx'
import LoginSplash from './components/LoginSplash.jsx'
import ConfirmModal from './components/ConfirmModal.jsx'
import Sidebar from './components/Sidebar.jsx'
import MobileNav from './components/MobileNav.jsx'
import BottomNav from './components/BottomNav.jsx'
import TopbarMobile from './components/TopbarMobile.jsx'
import AuthGate from './components/AuthGate.jsx'
import Landing from './components/Landing.jsx'
import { getSessionUser, logout, sincronizarSesionSupabase } from './lib/auth.js'
import { vistaBloqueada, requiereDni } from './components/navConfig.js'
import DniRequerido from './components/panels/DniRequerido.jsx'

import PanelGeneral from './components/panels/PanelGeneral.jsx'
import Scanner from './components/panels/Scanner.jsx'
import Face from './components/panels/Face.jsx'
import Agenda from './components/panels/Agenda.jsx'
import Docs from './components/panels/Docs.jsx'
import Checklist from './components/panels/Checklist.jsx'
import Score from './components/panels/Score.jsx'
import Sos from './components/panels/Sos.jsx'
import Perfil from './components/panels/Perfil.jsx'
import Vehiculos from './components/panels/Vehiculos.jsx'
import Garantias from './components/panels/Garantias.jsx'
import Alertas from './components/panels/Alertas.jsx'

import PanelOperativo from './components/panels/employee/PanelOperativo.jsx'
import InspeccionIA from './components/panels/employee/InspeccionIA.jsx'
import VerificacionBiometrica from './components/panels/employee/VerificacionBiometrica.jsx'
import ChecklistTecnico from './components/panels/employee/ChecklistTecnico.jsx'
import Piezas from './components/panels/employee/Piezas.jsx'
import ProgramacionServicios from './components/panels/employee/ProgramacionServicios.jsx'
import MonitoreoConductores from './components/panels/employee/MonitoreoConductores.jsx'
import AlertasRiesgo from './components/panels/employee/AlertasRiesgo.jsx'
import Clientes from './components/panels/employee/Clientes.jsx'
import IndicadoresEmpresa from './components/panels/employee/IndicadoresEmpresa.jsx'
import LaboratorioIA from './components/panels/employee/LaboratorioIA.jsx'
import RecomendacionesIA from './components/panels/employee/RecomendacionesIA.jsx'

const CLIENT_PANELS = {
  panel: PanelGeneral,
  scanner: Scanner,
  face: Face,
  agenda: Agenda,
  docs: Docs,
  checklist: Checklist,
  score: Score,
  sos: Sos,
  perfil: Perfil,
  vehiculos: Vehiculos,
  garantias: Garantias,
  alertas: Alertas,
}

const EMPLOYEE_PANELS = {
  'op-panel': PanelOperativo,
  'inspeccion-ia': InspeccionIA,
  'verif-biometrica': VerificacionBiometrica,
  'checklist-tecnico': ChecklistTecnico,
  piezas: Piezas,
  programacion: ProgramacionServicios,
  'monitoreo-conductores': MonitoreoConductores,
  'alertas-riesgo': AlertasRiesgo,
  clientes: Clientes,
  'ia-indicadores': IndicadoresEmpresa,
  'ia-laboratorio': LaboratorioIA,
  'ia-recomendaciones': RecomendacionesIA,
}

const DEFAULT_VIEW = { cliente: 'panel', empleado: 'op-panel' }
// Un cliente sin DNI verificado arranca directamente en la verificación.
const vistaInicial = (u) => (requiereDni(u) ? 'face' : DEFAULT_VIEW[u?.rol || 'cliente'])

export default function App() {
  const [user, setUser] = useState(() => getSessionUser())
  const [view, setView] = useState(() => vistaInicial(getSessionUser()))
  const [theme, setTheme] = useState(() => localStorage.getItem('ds_theme') || 'dark')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [splash, setSplash] = useState(false)
  // La animación de login ya cubrió toda la pantalla: recién ahí se monta el panel.
  const [cubierto, setCubierto] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [entrada, setEntrada] = useState(null) // null = portada | 'login' | 'signup'

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.setAttribute('data-bs-theme', theme) // Bootstrap (inputs, modales)
    try { localStorage.setItem('ds_theme', theme) } catch { /* modo privado */ }
  }, [theme])

  // Si hay Supabase configurado, confirma con el servidor apenas carga la
  // app (la primera pantalla usa la copia local al instante; esto corrige
  // en segundo plano si la sesión real ya no es válida, o la completa si
  // se inició sesión desde otro dispositivo).
  useEffect(() => {
    sincronizarSesionSupabase().then((perfil) => {
      if (perfil) { setUser(perfil); setView((v) => v || vistaInicial(perfil)) }
      else if (getSessionUser() === null) { setUser(null) }
    }).catch(() => { /* sin internet o Supabase caído: seguimos con la copia local */ })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleTheme = () => {
    const root = document.documentElement
    root.classList.add('theme-anim')
    setTheme((t) => (t === 'light' ? 'dark' : 'light'))
    setTimeout(() => root.classList.remove('theme-anim'), 450)
  }

  const changeView = (v) => {
    setView(v)
    window.scrollTo(0, 0)
  }

  const handleAuth = (u) => {
    setUser(u)
    setView(vistaInicial(u))
    setCubierto(false) // el panel NO se monta hasta que la gota cubra la pantalla
    setSplash(true) // dispara la animación de "gota" que lleva al panel
  }

  const handleLogout = () => setConfirmLogout(true)

  const doLogout = async () => {
    await logout()
    setMobileNavOpen(false)
    setConfirmLogout(false)
    setEntrada(null)
    setUser(null)
  }

  if (!user) {
    if (!entrada) return <Landing onEnter={setEntrada} />
    return (
      <>
        <BlobField />
        <AuthGate onAuth={handleAuth} initialMode={entrada} onBackToLanding={() => setEntrada(null)} />
      </>
    )
  }

  const role = user.rol
  const PANELS = role === 'empleado' ? EMPLOYEE_PANELS : CLIENT_PANELS
  const bloqueadoPorDni = vistaBloqueada(user, view)
  const Panel = bloqueadoPorDni ? DniRequerido : (PANELS[view] || PANELS[DEFAULT_VIEW[role]])

  // Mientras la animación de login no haya cubierto la pantalla, se muestra
  // SOLO el fondo + la animación. Así no se ve el panel "de golpe" antes de
  // la animación (y la cámara/IA del panel tampoco arrancan detrás).
  const bloqueado = splash && !cubierto

  return (
    <>
      {bloqueado ? (
        <BlobField key="fondo-splash" />
      ) : (
        <Fragment key="dashboard">
          <WaveBackground />
          <div id="app">
            <Sidebar view={view} setView={changeView} user={user} onLogout={handleLogout} />

            <MobileNav
              open={mobileNavOpen}
              onClose={() => setMobileNavOpen(false)}
              view={view}
              setView={changeView}
              role={role}
              user={user}
              onLogout={handleLogout}
            />

            <main className="flex-grow-1">
              <TopbarMobile onOpenMenu={() => setMobileNavOpen(true)} />

              {/* key = id de cuenta: al cambiar de sesión, cada panel arranca con sus propios datos */}
              <Panel key={user.id + view + (bloqueadoPorDni ? '-lock' : '')} user={user} onUserChange={setUser} onNavigate={changeView} theme={theme} onToggleTheme={toggleTheme} />
            </main>
          </div>

          <BottomNav view={view} setView={changeView} onOpenMore={() => setMobileNavOpen(true)} role={role} user={user} />
        </Fragment>
      )}

      {/* La animación queda siempre en la misma posición del árbol: no se reinicia al montar el panel */}
      {splash && (
        <LoginSplash
          key="splash"
          onCover={() => setCubierto(true)}
          onDone={() => setSplash(false)}
        />
      )}
      {confirmLogout && (
        <ConfirmModal
          onConfirm={doLogout}
          onCancel={() => setConfirmLogout(false)}
        />
      )}
    </>
  )
}
