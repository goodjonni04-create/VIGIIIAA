import { useEffect, useRef, useState } from 'react'
import Brand, { BrandMark } from './Brand.jsx'
import DriverAnimation from './DriverAnimation.jsx'
import { getUsers } from '../lib/auth.js'
import '../landing.css'
import {
  IcScanner, IcFace, IcTruck, IcShieldCheck, IcArrowRight, IcDoc, IcChecklist,
  IcWrench, IcWarning, IcBell, IcReceipt, IcShield, IcUser, IcCar,
  IcGlobe, IcMonitor, IcPhone,
} from './Icons.jsx'

// ---------------------------------------------------------------
// Contenido de la portada. Todo lo que se afirma aquí existe en el
// proyecto (ver README y los paneles); no se anuncian funciones
// que la app no tenga.
// ---------------------------------------------------------------

// Funciones principales, cada una con su detalle y una vista de ejemplo.
const FUNCIONES = [
  {
    id: 'copiloto',
    Icon: IcScanner,
    titulo: 'Copiloto de vía',
    resumen: 'Mientras manejas, la cámara reconoce lo que hay adelante y te avisa sin que tengas que quitar la vista del camino.',
    puntos: [
      'Reconoce peatones, vehículos, semáforos y señales como PARE en tiempo real.',
      'Filtros propios (umbral por clase y confirmación en 2 cuadros) para reducir falsas alarmas.',
      'Te avisa por pantalla, sonido y voz, según lo que hayas activado en tus preferencias de alerta.',
    ],
    visual: [
      { tono: 'bad', t: 'Peatón adelante', s: 'aviso de voz' },
      { tono: 'warn', t: 'Semáforo detectado', s: 'confirmado' },
      { tono: 'ok', t: 'Señal de PARE', s: 'confirmado' },
      { tono: 'ok', t: 'Vehículo en tu carril', s: 'seguimiento' },
    ],
  },
  {
    id: 'atencion',
    Icon: IcFace,
    titulo: 'Monitor de atención',
    resumen: 'VIGÍA también te cuida a ti: vigila tu rostro para detectar cuando te estás durmiendo o te distraes.',
    puntos: [
      'Analiza 68 puntos de tu cara para medir qué tan abiertos están tus ojos y hacia dónde miras.',
      'Detecta somnolencia y distracción, y te avisa antes de que sea tarde.',
      'Cuando salta un aviso, guarda automáticamente un clip tipo dashcam con el momento (unos segundos antes y después).',
    ],
    visual: [
      { tono: 'ok', t: 'Conductor atento', s: 'ojos abiertos' },
      { tono: 'warn', t: 'Distracción', s: 'mirada fuera de la vía' },
      { tono: 'bad', t: 'Somnolencia', s: 'clip guardado' },
    ],
  },
  {
    id: 'vehiculos',
    Icon: IcTruck,
    titulo: 'Escáner de vehículos',
    resumen: 'Apunta la cámara a un vehículo, o sube una foto, y VIGÍA lo identifica por ti.',
    puntos: [
      'Primero localiza el vehículo en la imagen y luego lo clasifica.',
      'Estima el color a partir del recorte del propio vehículo.',
      'Guarda tus vehículos en tu cuenta para tenerlos siempre a la mano.',
    ],
    visual: [
      { tono: 'ok', t: 'Vehículo localizado', s: 'paso 1' },
      { tono: 'ok', t: 'Tipo y marca', s: 'paso 2' },
      { tono: 'ok', t: 'Color estimado', s: 'paso 3' },
    ],
  },
  {
    id: 'identidad',
    Icon: IcShieldCheck,
    titulo: 'Identidad verificada',
    resumen: 'Verifica que quien usa la cuenta es quien dice ser, todo sin salir de tu dispositivo.',
    puntos: [
      'Lee el documento con OCR para confirmar que es un DNI.',
      'Compara el rostro del documento con el de la cámara en vivo.',
      'Verificación en dos pasos opcional: un código llega a tu correo cada vez que inicias sesión.',
    ],
    visual: [
      { tono: 'ok', t: 'Documento reconocido', s: 'OCR' },
      { tono: 'ok', t: 'Rostro coincide', s: 'cámara en vivo' },
      { tono: 'warn', t: 'Código por correo', s: 'opcional' },
    ],
  },
]

// Herramientas adicionales que ya trae la app.
const HERRAMIENTAS = [
  { Icon: IcWrench, t: 'Agenda de servicios', d: 'Programa mantenimientos y revisa cuáles están por vencer, agrupados por urgencia.' },
  { Icon: IcDoc, t: 'Documentos y vencimientos', d: 'Ten a la mano tus papeles y no te pierdas ninguna fecha límite.' },
  { Icon: IcChecklist, t: 'Checklist de viaje', d: 'Una lista antes de salir para no olvidar lo importante.' },
  { Icon: IcReceipt, t: 'Garantías y comprobantes', d: 'Guarda comprobantes y garantías de tu vehículo en un solo lugar.' },
  { Icon: IcWarning, t: 'Emergencias', d: 'Botón de auxilio con números de emergencia y tus propios contactos.' },
  { Icon: IcBell, t: 'Preferencias de alerta', d: 'Elige cómo quieres que te avise VIGÍA: pantalla, sonido o voz.' },
]

// Argumentos de "por qué VIGÍA".
const POR_QUE = [
  { Icon: IcShield, t: 'Tu video no sale de tu dispositivo', d: 'La IA corre en tu propio equipo. No hay servidores que reciban tus imágenes ni tus grabaciones.' },
  { Icon: IcUser, t: 'Tus datos se quedan contigo', d: 'Cuentas, vehículos y clips se guardan en el dispositivo donde instalas VIGÍA, no en una base de datos ajena.' },
  { Icon: IcReceipt, t: 'Gratis y sin suscripciones', d: 'Usa modelos de IA abiertos y no depende de servicios de pago para funcionar.' },
  { Icon: IcBell, t: 'Te avisa de tres maneras', d: 'Alerta en pantalla, sonido y voz: no tienes que mirar el celular para enterarte.' },
  { Icon: IcCar, t: 'Un solo lugar para todo', d: 'Vigilancia de la vía, monitor de atención, dashcam y mantenimiento de tu vehículo, en una misma app.' },
  { Icon: IcScanner, t: 'Sin hardware especial', d: 'Alcanza con la cámara de tu celular o de tu computadora. No necesitas comprar ningún aparato aparte.' },
]

const PASOS = [
  { t: 'Crea tu cuenta gratis', d: 'Regístrate con tu correo. Tu cuenta se crea en tu dispositivo, no en un servidor.' },
  { t: 'Activa la cámara', d: 'VIGÍA te pide permiso para usar la cámara y carga los modelos de IA (la primera vez necesita internet).' },
  { t: 'Maneja tranquilo', d: 'Recibes avisos de la vía y de tu atención, y los momentos importantes quedan guardados como clips.' },
]

const PLATAFORMAS = [
  { Icon: IcGlobe, t: 'Navegador', d: 'Ábrelo como página web en Chrome, Edge u otro navegador, sin instalar nada.' },
  { Icon: IcMonitor, t: 'Escritorio', d: 'App de escritorio con ventana propia para Windows, macOS y Linux.' },
  { Icon: IcPhone, t: 'Android', d: 'Versión para celular Android, ideal para llevarla en el auto.' },
]

// Franja de chips que se desplaza sola, debajo del hero.
const MARQUEE = [
  'Copiloto de vía', 'Monitor de atención', 'Escáner de vehículos', 'Verificación de DNI',
  'Grabación por día', 'Agenda de mantenimiento', 'Checklist de viaje', 'Botón SOS',
  'Navegador', 'Escritorio', 'Android',
]

// "El problema real": por qué existe VIGÍA.
const PROBLEMAS = [
  'Cuesta notar el momento exacto en que empiezas a perder la atención.',
  'Un segundo distraído puede ser la diferencia entre llegar bien o no llegar.',
  'Si pasa algo en el camino, casi nunca queda un registro de lo que ocurrió.',
]
const CITA = 'VIGÍA es como llevar un copiloto que nunca se cansa: vigila la vía, te cuida a ti, y guarda el momento si algo pasa — todo sin salir de tu dispositivo.'

// Flujo de "cómo funciona", con la marca de VIGÍA en el nodo central.
const PROCESO_NODOS = [
  { Icon: IcUser, t: 'Tú', s: 'activas la cámara' },
  { mark: true, t: 'VIGÍA', s: 'analiza en tu dispositivo' },
  { Icon: IcBell, t: 'Avisos', s: 'a tiempo, sin distraerte' },
]
const PROCESO_FLECHAS = ['ANALIZA', 'AVISA']

// Tecnología abierta sobre la que corre VIGÍA (nombres reales, sin costo).
const TECNOLOGIA = [
  { t: 'TensorFlow.js', d: 'Motor de IA que corre dentro de tu navegador.' },
  { t: 'MediaPipe', d: 'Detección de objetos y manos, de Google.' },
  { t: 'face-api.js', d: 'Reconocimiento y puntos de referencia del rostro.' },
  { t: 'Tesseract.js', d: 'Lector de texto (OCR) para verificar el DNI.' },
]

const FAQ = [
  { q: '¿Mis videos se suben a algún servidor?', a: 'No. El análisis de la cámara y las grabaciones ocurren en tu dispositivo. VIGÍA no tiene un servidor que reciba tu video.' },
  { q: '¿Necesita internet?', a: 'La primera vez sí: descarga los modelos de IA y el lector de texto del DNI. Después de eso el análisis de la cámara lo hace tu propio equipo.' },
  { q: '¿Cuánto cuesta?', a: 'Nada. VIGÍA está construido con herramientas gratuitas y no requiere suscripción.' },
  { q: '¿Dónde se guardan mis datos?', a: 'En el almacenamiento local del dispositivo donde usas VIGÍA. La versión web y la de escritorio guardan sus datos por separado.' },
  { q: '¿Reemplaza mi atención al volante?', a: 'No. VIGÍA es una ayuda: puede fallar, y nada sustituye tu atención y tu responsabilidad al conducir.' },
]

// Redes sociales: cambia los enlaces (href) cuando tengas las cuentas reales.
const REDES = [
  {
    nombre: 'Instagram', href: '#',
    icono: (<><rect x="4" y="4" width="16" height="16" rx="4.5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.8" cy="7.2" r=".6" fill="currentColor" /></>),
  },
  {
    nombre: 'Facebook', href: '#',
    icono: (<path d="M14.2 8.2h1.9V5.1h-2.4c-2.4 0-3.7 1.5-3.7 3.7v1.8H8v3.1h2v5.3h3.2v-5.3h2.4l.4-3.1h-2.8V9.1c0-.6.3-.9 1-.9z" fill="currentColor" stroke="none" />),
  },
  {
    nombre: 'TikTok', href: '#',
    icono: (<><path d="M13.5 4v10.4a3.3 3.3 0 1 1-3.3-3.3" /><path d="M13.5 4c.4 2.5 1.9 4 4.5 4.2" /></>),
  },
  {
    nombre: 'X (Twitter)', href: '#',
    icono: (<path d="M5 5l14 14M19 5L5 19" />),
  },
  {
    nombre: 'LinkedIn', href: '#',
    icono: (<><rect x="5" y="10" width="3" height="9" fill="currentColor" stroke="none" /><circle cx="6.5" cy="6.6" r="1.8" fill="currentColor" stroke="none" /><path d="M11 10h3v1.3c.5-.9 1.6-1.5 3-1.5 2.6 0 3 1.7 3 3.8V19h-3v-4.6c0-1.1-.1-2-1.4-2s-1.6.9-1.6 2V19h-3z" fill="currentColor" stroke="none" /></>),
  },
]

// Comparación honesta y genérica (no se nombra a ninguna app en particular).
const COMPARA = [
  { f: 'Tu video', us: 'Se queda en tu dispositivo', nube: 'Suele procesarse en servidores externos', nada: '—' },
  { f: 'Costo', us: 'Gratis', nube: 'Suele requerir suscripción', nada: 'Sin costo, sin ayuda' },
  { f: 'Vigila la vía', us: 'Sí, con IA en vivo', nube: 'Depende de la app', nada: 'Solo tus ojos' },
  { f: 'Vigila tu atención', us: 'Sí: somnolencia y distracción', nube: 'Depende de la app', nada: 'No' },
  { f: 'Avisos por voz y sonido', us: 'Sí', nube: 'Depende de la app', nada: 'No' },
  { f: 'Registro del momento', us: 'Clips automáticos al saltar un aviso', nube: 'Depende de la app', nada: 'No hay evidencia' },
]

function irA(e, id) {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function Landing({ onEnter }) {
  const [cuentas] = useState(() => {
    try { return getUsers().length } catch { return 0 }
  })
  const rootRef = useRef(null)
  const [scrolled, setScrolled] = useState(false)
  const [progress, setProgress] = useState(0)

  // Header con sombra tras el primer scroll, y barra de progreso de lectura
  // arriba de todo — detalles finos de una landing "premium" sin afectar
  // ninguna función existente.
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - doc.clientHeight
      setScrolled(doc.scrollTop > 8)
      setProgress(max > 0 ? Math.min(100, (doc.scrollTop / max) * 100) : 0)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Animación de entrada al hacer scroll. Si el navegador no soporta
  // IntersectionObserver, todo se muestra normal (sin animación).
  useEffect(() => {
    const root = rootRef.current
    if (!root || !('IntersectionObserver' in window)) return
    root.classList.add('reveal-on')
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target) }
      })
    }, { threshold: 0.12 })
    root.querySelectorAll('.reveal').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <div className="landing" ref={rootRef}>
      <div className="landing-progress" style={{ width: progress + '%' }} aria-hidden="true" />

      {/* ---------- Cabecera ---------- */}
      <header className={'landing-header' + (scrolled ? ' is-scrolled' : '')}>
        <div className="landing-wrap">
          <Brand size={32} />
          <nav className="landing-nav" aria-label="Secciones">
            <a href="#funciones" onClick={(e) => irA(e, 'funciones')}>Funciones</a>
            <a href="#por-que" onClick={(e) => irA(e, 'por-que')}>Por qué VIGÍA</a>
            <a href="#como-funciona" onClick={(e) => irA(e, 'como-funciona')}>Cómo funciona</a>
            <a href="#preguntas" onClick={(e) => irA(e, 'preguntas')}>Preguntas</a>
          </nav>
          <div className="d-flex align-items-center gap-2">
            <button className="btn btn-outline-soft btn-sm" onClick={() => onEnter('login')}>Iniciar sesión</button>
            <button className="btn btn-red btn-sm" onClick={() => onEnter('signup')}>Crear cuenta</button>
          </div>
        </div>
      </header>

      <div className="landing-wrap">
        {/* ---------- Hero: texto a la izquierda, escena a la derecha ---------- */}
        <section className="landing-hero">
          <div className="landing-hero-grid">
            <div className="landing-hero-copy">
              <span className="pill-tag ok">Copiloto de conducción con IA</span>
              <h1>Maneja más seguro,<br /><em>sin dejar de ver el camino.</em></h1>
              <p className="landing-hero-lead">
                VIGÍA vigila la vía y te cuida a ti: reconoce el entorno, detecta
                somnolencia o distracción y guarda los momentos importantes. Todo
                corre en tu propio dispositivo, sin mandar tu video a ningún servidor.
              </p>
              <div className="landing-cta">
                <button className="btn btn-red btn-shine" onClick={() => onEnter('signup')}>
                  Crear cuenta gratis <IcArrowRight style={{ width: 16, height: 16, marginLeft: 6 }} />
                </button>
                <button className="btn btn-outline-soft" onClick={() => onEnter('login')}>Ya tengo cuenta</button>
              </div>
              <div className="landing-trust">
                <span>100% gratis</span>
                <span>Tu video no se sube a ningún servidor</span>
                <span>Sin hardware extra</span>
              </div>
              {cuentas > 0 && (
                <div className="feature-note mt-3">
                  {cuentas} {cuentas === 1 ? 'cuenta creada' : 'cuentas creadas'} en este dispositivo.
                </div>
              )}
            </div>

            <div className="landing-hero-visual">
              <div className="landing-stage">
                <DriverAnimation />
                <div className="det det-1" aria-hidden="true"><i /> Vehículo <b>96%</b></div>
                <div className="det det-3" aria-hidden="true"><i /> Atención OK <b>98%</b></div>
                <div className="landing-stage-caption">Así te acompaña VIGÍA en cada viaje: vigila la vía, te cuida y guarda el momento.</div>
                <div className="hero-float-badge b2" aria-hidden="true">
                  <span className="icon-circle" style={{ width: 32, height: 32 }}><IcFace style={{ width: 15, height: 15 }} /></span>
                  <div>
                    <strong>68 puntos faciales</strong>
                    <span>monitor de atención</span>
                  </div>
                </div>
                <div className="hero-float-badge" aria-hidden="true">
                  <span className="icon-circle tone-ok" style={{ width: 32, height: 32 }}><IcBell style={{ width: 15, height: 15 }} /></span>
                  <div>
                    <strong>Aviso a tiempo</strong>
                    <span>ejemplo de la app</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ---------- Franja de funciones, se desplaza sola ---------- */}
      <div className="landing-marquee" aria-hidden="true">
        <div className="landing-marquee-track">
          {[...MARQUEE, ...MARQUEE].map((m, i) => (
            <span key={i}>{m}</span>
          ))}
        </div>
      </div>

      <div className="landing-wrap">
        {/* ---------- Cifras ---------- */}
        <section className="landing-stats reveal" aria-label="VIGÍA en cifras">
          <div className="landing-stats-grid">
            <div className="card-glass stat-card"><strong>100%</strong><span>del análisis de cámara ocurre en tu dispositivo</span></div>
            <div className="card-glass stat-card"><strong>0</strong><span>servidores que reciban tu video</span></div>
            <div className="card-glass stat-card"><strong>3</strong><span>tipos de aviso: pantalla, sonido y voz</span></div>
            <div className="card-glass stat-card"><strong>3</strong><span>versiones: navegador, escritorio y Android</span></div>
          </div>
        </section>

        {/* ---------- Vista previa de la app (ilustrativa) ---------- */}
        <section className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Por dentro</span>
            <h2>Así se ve tu copiloto <em>en marcha</em></h2>
            <p>Puntaje de atención, estado de tu rostro y avisos recientes, todo en una sola vista. Ejemplo ilustrativo.</p>
          </div>
          <div className="app-preview" aria-hidden="true">
            <div className="card-glass ap-card reveal">
              <h4>Atención <em>● en vivo</em></h4>
              <div className="ap-ring">
                <svg viewBox="0 0 130 130">
                  <defs><linearGradient id="apGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff8a5c" /><stop offset="1" stopColor="#ef3b3b" /></linearGradient></defs>
                  <circle className="bg" cx="65" cy="65" r="56" /><circle className="fg" cx="65" cy="65" r="56" />
                </svg>
                <b>92<small>puntaje</small></b>
              </div>
              <div className="ap-legend">Conductor atento</div>
            </div>
            <div className="card-glass ap-card reveal">
              <h4>Estado del conductor</h4>
              <div className="ap-bar ok" style={{ '--w': '94%' }}><div>Ojos abiertos <span>94%</span></div><i /></div>
              <div className="ap-bar ok" style={{ '--w': '88%' }}><div>Mirada en la vía <span>88%</span></div><i /></div>
              <div className="ap-bar warn" style={{ '--w': '24%' }}><div>Riesgo de somnolencia <span>24%</span></div><i /></div>
            </div>
            <div className="card-glass ap-card reveal">
              <h4>Avisos recientes</h4>
              <div className="ap-log">
                <div className="fv-row bad"><span className="fv-tag" /> <b>Peatón adelante</b> <small>voz</small></div>
                <div className="fv-row warn"><span className="fv-tag" /> <b>Distracción</b> <small>clip</small></div>
                <div className="fv-row ok"><span className="fv-tag" /> <b>Señal de PARE</b> <small>ok</small></div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- El problema real ---------- */}
        <section className="landing-block">
          <div className="problem-grid">
            <div className="card-glass problem-mock reveal" aria-hidden="true">
              <div className="feature-visual-chrome"><span /><span /><span /></div>
              <div className="copilot-alert bad" style={{ position: 'static', marginBottom: 10 }}>
                <IcWarning style={{ width: 16, height: 16 }} /> Somnolencia detectada
              </div>
              <div className="fv-row warn"><span className="fv-tag" /> <b>Distracción</b> <small>mirada fuera de la vía</small></div>
              <div className="fv-row ok"><span className="fv-tag" /> <b>Clip guardado</b> <small>0:32 antes y después</small></div>
            </div>
            <div className="reveal">
              <span className="section-eyebrow">El problema real</span>
              <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 'clamp(24px,3.4vw,34px)', margin: '0 0 14px' }}>
                Manejar cansado <em>no avisa</em> antes de pasar
              </h2>
              <p style={{ color: 'var(--text-dim)', fontSize: 14.5, lineHeight: 1.65, margin: '0 0 20px' }}>
                Confiar solo en "aguantar un poco más" no siempre alcanza. Estas son
                las razones concretas por las que construimos VIGÍA.
              </p>
              <div className="problem-list">
                {PROBLEMAS.map((p) => (
                  <div className="problem-item" key={p}><IcWarning style={{ width: 16, height: 16 }} /> <span>{p}</span></div>
                ))}
              </div>
              <div className="quote-box">{CITA}</div>
            </div>
          </div>
        </section>

        {/* ---------- Funciones en detalle ---------- */}
        <section id="funciones" className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Funciones</span>
            <h2>Todo lo que hace VIGÍA <em>por ti</em></h2>
            <p>Cuatro herramientas de IA trabajando juntas mientras tú te concentras en manejar.</p>
          </div>

          {FUNCIONES.map(({ id, Icon, titulo, resumen, puntos, visual }, i) => (
            <div className={'feature-row reveal' + (i % 2 ? ' flip' : '')} key={id}>
              <div className="feature-copy">
                <span className="feature-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <div className="icon-circle"><Icon /></div>
                <h3>{titulo}</h3>
                <p>{resumen}</p>
                <ul className="feature-list">
                  {puntos.map((p) => <li key={p}>{p}</li>)}
                </ul>
              </div>
              <div className="card-glass feature-visual" aria-hidden="true">
                <div className="feature-visual-chrome">
                  <span /><span /><span />
                  <span className="feature-note" style={{ marginLeft: 'auto' }}>Ejemplo ilustrativo</span>
                </div>
                {visual.map((v) => (
                  <div className={'fv-row ' + v.tono} key={v.t}>
                    <span className="fv-tag" /> <b>{v.t}</b> <small>{v.s}</small>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* ---------- Más herramientas ---------- */}
        <section className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Y además</span>
            <h2>Cuida tu vehículo, <em>no solo el viaje</em></h2>
            <p>VIGÍA incluye lo necesario para tener tu auto al día y estar listo ante una emergencia.</p>
          </div>
          <div className="tools-grid">
            {HERRAMIENTAS.map(({ Icon, t, d }) => (
              <div className="card-glass tool-card reveal" key={t}>
                <div className="icon-circle"><Icon /></div>
                <strong>{t}</strong>
                <p>{d}</p>
              </div>
            ))}
          </div>
          <div className="card-glass reveal" style={{ marginTop: 16, display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div className="icon-circle" style={{ color: 'var(--red)' }}><IcUser /></div>
            <div style={{ flex: '1 1 320px' }}>
              <strong style={{ fontSize: 16 }}>¿Trabajas en un taller o con una flota?</strong>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.6, color: 'var(--text-dim)' }}>
                Con una cuenta de empleado accedes a un panel operativo con inspección con IA, checklist técnico,
                control de piezas, programación de servicios, monitoreo de conductores, alertas de riesgo y el
                listado de clientes registrados.
              </p>
            </div>
          </div>
        </section>

        {/* ---------- Por qué VIGÍA ---------- */}
        <section id="por-que" className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Por qué VIGÍA</span>
            <h2>Una <em>mejor opción</em> que otras apps, o que no usar nada</h2>
            <p>Estos son los motivos concretos por los que VIGÍA se distingue.</p>
          </div>
          <div className="why-grid">
            {POR_QUE.map(({ Icon, t, d }) => (
              <div className="card-glass why-card reveal" key={t}>
                <div className="icon-circle"><Icon /></div>
                <div><strong>{t}</strong><p>{d}</p></div>
              </div>
            ))}
          </div>

          <div className="card-glass compare-wrap reveal">
            <table className="compare">
              <thead>
                <tr>
                  <th></th>
                  <th className="us">VIGÍA</th>
                  <th>Apps que usan la nube</th>
                  <th>Conducir sin asistencia</th>
                </tr>
              </thead>
              <tbody>
                {COMPARA.map((r) => (
                  <tr key={r.f}>
                    <td>{r.f}</td>
                    <td className="us"><span className="yes">✓</span>{r.us}</td>
                    <td>{r.nube}</td>
                    <td>{r.nada}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="compare-note">
            Comparación general, sin mencionar ninguna app en particular: las funciones de otras aplicaciones varían.
          </p>
        </section>

        {/* ---------- Cómo funciona ---------- */}
        <section id="como-funciona" className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Cómo funciona</span>
            <h2>Listo para usar en <em>tres pasos</em></h2>
          </div>

          <div className="flow-diagram reveal" aria-hidden="true">
            {PROCESO_NODOS.map((n, i) => (
              <div className="flow-node-wrap" key={n.t}>
                <div className="flow-node">
                  {n.mark ? <BrandMark size={30} /> : <n.Icon style={{ width: 22, height: 22 }} />}
                </div>
                <strong>{n.t}</strong>
                <span>{n.s}</span>
                {i < PROCESO_NODOS.length - 1 && (
                  <div className="flow-arrow"><span>{PROCESO_FLECHAS[i]}</span></div>
                )}
              </div>
            ))}
          </div>

          <div className="steps">
            {PASOS.map((p) => (
              <div className="card-glass step reveal" key={p.t}>
                <strong>{p.t}</strong>
                <p>{p.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Plataformas ---------- */}
        <section className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Dónde usarlo</span>
            <h2>En el dispositivo <em>que prefieras</em></h2>
            <p>Es el mismo código en todas las versiones.</p>
          </div>
          <div className="platforms">
            {PLATAFORMAS.map(({ Icon, t, d }) => (
              <div className="card-glass platform reveal" key={t}>
                <div className="icon-circle"><Icon /></div>
                <strong>{t}</strong>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Tecnología abierta ---------- */}
        <section className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Cómo está hecho</span>
            <h2>Construido sobre <em>tecnología abierta</em></h2>
            <p>Nada de caja negra: estas son las piezas de código abierto que hacen posible VIGÍA, todas corriendo en tu propio dispositivo.</p>
          </div>
          <div className="tech-grid">
            {TECNOLOGIA.map((t) => (
              <div className="card-glass tech-card reveal" key={t.t}>
                <strong>{t.t}</strong>
                <p>{t.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Preguntas frecuentes ---------- */}
        <section id="preguntas" className="landing-block">
          <div className="section-head reveal">
            <span className="section-eyebrow">Preguntas frecuentes</span>
            <h2>Lo que <em>más nos preguntan</em></h2>
          </div>
          <div className="faq reveal">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ---------- Llamado final ---------- */}
        <section className="landing-final reveal">
          <div className="landing-final-box">
            <span className="cta-badge">Disponible ahora mismo</span>
            <h2>Empieza a manejar con un copiloto</h2>
            <p>Crea tu cuenta gratis en menos de un minuto. Sin tarjeta, sin suscripciones.</p>
            <button className="btn-light-red" onClick={() => onEnter('signup')}>
              Crear cuenta gratis <IcArrowRight style={{ width: 16, height: 16, marginLeft: 6, verticalAlign: '-3px' }} />
            </button>
          </div>
        </section>
      </div>

      {/* ---------- Pie de página con redes sociales ---------- */}
      <footer className="landing-footer">
        <div className="landing-wrap">
          <div className="footer-grid">
            <div className="footer-brand">
              <Brand size={28} showSub />
              <p>El copiloto de conducción con IA que corre en tu dispositivo. Vigila la vía, te cuida a ti y guarda los momentos importantes.</p>
              <div className="social">
                {REDES.map((r) => (
                  <a
                    key={r.nombre}
                    href={r.href}
                    onClick={r.href === '#' ? (e) => e.preventDefault() : undefined}
                    aria-label={r.nombre}
                    title={r.nombre}
                    target={r.href === '#' ? undefined : '_blank'}
                    rel="noopener noreferrer"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {r.icono}
                    </svg>
                  </a>
                ))}
              </div>
            </div>
            <div className="footer-col">
              <h4>Explora</h4>
              <a href="#funciones" onClick={(e) => irA(e, 'funciones')}>Funciones</a>
              <a href="#por-que" onClick={(e) => irA(e, 'por-que')}>Por qué VIGÍA</a>
              <a href="#como-funciona" onClick={(e) => irA(e, 'como-funciona')}>Cómo funciona</a>
              <a href="#preguntas" onClick={(e) => irA(e, 'preguntas')}>Preguntas frecuentes</a>
            </div>
            <div className="footer-col">
              <h4>Tu cuenta</h4>
              <a href="#" onClick={(e) => { e.preventDefault(); onEnter('login') }}>Iniciar sesión</a>
              <a href="#" onClick={(e) => { e.preventDefault(); onEnter('signup') }}>Crear cuenta</a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} VIGÍA. Todos los derechos reservados.</span>
            <span>El copiloto es una ayuda: no reemplaza tu atención al volante.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
