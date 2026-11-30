import { useEffect, useMemo, useState } from 'react'
import Tabs from '../../ia/Tabs.jsx'
import { getUsers, listarClientesSupabase } from '../../../lib/auth.js'
import { supabaseConfigurado } from '../../../lib/supabaseClient.js'

// Panel de empleados: recomendación de acciones de seguridad con IA.
// Todo el cálculo (árbol de decisión, híbrido, validación cruzada) corre en el
// servidor Java (carpeta /java). Este componente solo lo consulta por /api/*.

const R = ['Fatiga', 'Distracción', 'Velocidad', 'Mantenimiento']
const VARS = ['Edad', 'Experiencia', 'Km/sem', 'Score', 'Fatiga', 'Distracc.', 'Velocidad', 'Mantenim.']
const TABS = [
  { id: 'cliente', label: 'Cliente y árbol' },
  { id: 'catalogo', label: 'Catálogo recursivo' },
  { id: 'datos', label: 'Datos y patrones' },
  { id: 'modelos', label: 'Modelos y validación' },
  { id: 'evidencias', label: 'Encuesta, costos y casos' },
]
const f2 = (x) => Number(x).toFixed(2)
const fmt = (x) => (Math.abs(x) >= 100 ? Math.round(x) : +Number(x).toFixed(2))
const api = async (u, o) => {
  const r = await fetch(u, o)
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}
// Cada cliente real se vincula de forma estable a un perfil de conductor del
// modelo (hasta que la telemetría real alimente el sistema).
const perfilDe = (id, total) => {
  let h = 0
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % total
}
const corColor = (r) => `color-mix(in srgb, var(${r >= 0 ? '--green' : '--red'}) ${Math.round(Math.min(1, Math.abs(r)) * 70)}%, transparent)`

function Nodo({ n, l, feats }) {
  return (
    <div className={'reco-nd' + (n.on ? ' on' : '')}>
      <span className="reco-bx">
        {l && <i>{l} </i>}
        {n.f == null ? <b>★ {f2(n.m)}</b> : <>{feats[n.f]} ≤ {fmt(n.t)}?</>} <small>n={n.n} · μ={f2(n.m)}</small>
      </span>
      {n.f != null && (
        <div className="reco-ch">
          <Nodo n={n.l} l="Sí" feats={feats} />
          <Nodo n={n.r} l="No" feats={feats} />
        </div>
      )}
    </div>
  )
}

// ---- Catálogo jerárquico: funciones recursivas sobre el árbol categoría → subcategoría → acción ----
const contar = (n) => (n.a ? 1 : n.h.reduce((s, h) => s + contar(h), 0))
const profundidad = (n) => 1 + (n.h?.length ? Math.max(...n.h.map(profundidad)) : 0)
const costoTotal = (n) => (n.a ? n.a.costo : n.h.reduce((s, h) => s + costoTotal(h), 0))
const minutos = (n) => (n.a ? n.a.dur : n.h.reduce((s, h) => s + minutos(h), 0))

function Rama({ n, nivel = 0, ctx }) {
  if (n.a) {
    const a = n.a
    return (
      <div className={'reco-leaf' + (ctx.sel === a.id ? ' on' : '')} onClick={() => ctx.onSel(a.id)}>
        <span>{a.n}</span>
        {ctx.recs.includes(a.id) && <b style={{ color: 'var(--amber)' }}>★ recomendada</b>}
        <span className="feature-note">★{f2(ctx.media[a.id])} · {a.dur} min · S/{a.costo}</span>
      </div>
    )
  }
  return (
    <details open={nivel < 2} style={{ marginLeft: nivel ? 12 : 0 }}>
      <summary style={{ cursor: 'pointer', fontWeight: 600, padding: '3px 0' }}>
        {n.n} <span className="feature-note">({contar(n)} acc. · {minutos(n)} min · S/{costoTotal(n)})</span>
      </summary>
      {n.h.map((h, i) => <Rama key={i} n={h} nivel={nivel + 1} ctx={ctx} />)}
    </details>
  )
}

const Stat = ({ label, value, cls = '' }) => (
  <div className="col-6 col-md-3"><div className="card-glass"><div className="stat-label">{label}</div><div className={'stat-value ' + cls}>{value}</div></div></div>
)
const Barra = ({ etiqueta, v, max, otro, txt, ancho = 150 }) => (
  <div className="reco-row" style={{ gridTemplateColumns: `${ancho}px 1fr 56px` }}>
    <span>{etiqueta}</span><div><div className={'reco-bar' + (otro ? ' o' : '')} style={{ width: `${Math.min(100, (100 * v) / max)}%` }} /></div><b>{txt ?? f2(v)}</b>
  </div>
)

export default function RecomendacionesIA() {
  const [tab, setTab] = useState('cliente')
  const [B, setB] = useState(null)
  const [err, setErr] = useState(null)
  const [reintento, setReintento] = useState(0)
  const [nube, setNube] = useState(null)
  const [fuente, setFuente] = useState('registrados')
  const [q, setQ] = useState('')
  const [rg, setRg] = useState(-1)
  const [cid, setCid] = useState(0)
  const [etiqueta, setEtiqueta] = useState('')
  const [aid, setAid] = useState(-1)
  const [depth, setDepth] = useState(4)
  const [CL, setCL] = useState(null)
  const [CV, setCV] = useState(null)
  const [EN, setEN] = useState(null)
  const [CO, setCO] = useState(null)
  const [nFlota, setNFlota] = useState(500)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    setErr(null)
    api('/api/base').then(setB).catch(() => setErr('No se pudo conectar con el motor Java.'))
  }, [reintento])

  useEffect(() => {
    if (!supabaseConfigurado()) return
    listarClientesSupabase().then(setNube).catch(() => setNube([]))
  }, [])

  const registrados = useMemo(() => (nube ?? getUsers().filter((u) => u.rol === 'cliente')), [nube])
  useEffect(() => { if (registrados.length === 0) setFuente('flota') }, [registrados.length])

  const C = useMemo(() => (B ? B.c.map((r) => ({ id: r[0], edad: r[1], exp: r[2], km: r[3], score: r[4], al: [r[5], r[6], r[7], r[8]], rg: r[9] })) : []), [B])
  const A = useMemo(() => (B ? B.a.map((r) => ({ id: r[0], n: r[1], cat: r[2], sub: r[3], rg: r[4], dur: r[5], costo: r[6], int: r[7] })) : []), [B])
  const cat = useMemo(() => {
    const raiz = { n: 'Catálogo VIGIA', h: [] }
    A.forEach((a) => {
      let c = raiz.h.find((x) => x.n === a.cat); if (!c) { c = { n: a.cat, h: [] }; raiz.h.push(c) }
      let s = c.h.find((x) => x.n === a.sub); if (!s) { s = { n: a.sub, h: [] }; c.h.push(s) }
      s.h.push({ n: a.n, a })
    })
    return raiz
  }, [A])

  // Consultas al servidor Java según la pestaña
  useEffect(() => {
    if (!B || (tab !== 'cliente' && tab !== 'catalogo')) return
    let vivo = true
    api(`/api/cliente?id=${cid}&depth=${depth}&accion=${aid}`).then((d) => vivo && setCL(d)).catch(() => vivo && setErr('Se perdió la conexión con el motor Java.'))
    return () => { vivo = false }
  }, [B, tab, cid, depth, aid])
  useEffect(() => {
    if (!B || tab !== 'modelos') return
    let vivo = true
    setCV(null)
    api(`/api/cv?depth=${depth}`).then((d) => vivo && setCV(d)).catch(() => {})
    return () => { vivo = false }
  }, [B, tab, depth])
  useEffect(() => {
    if (!B || tab !== 'evidencias') return
    let vivo = true
    api('/api/encuesta').then((d) => vivo && setEN(d)).catch(() => {})
    api(`/api/costos?n=${nFlota}`).then((d) => vivo && setCO(d)).catch(() => {})
    return () => { vivo = false }
  }, [B, tab, nFlota, tick])

  if (err) {
    return (
      <section>
        <div className="topline"><div><h1 className="h4 mb-0">Recomendaciones IA</h1></div></div>
        <div className="card-glass">
          <div className="fw-semibold mb-2">{err}</div>
          <div className="feature-note mb-3">Este panel usa el servidor Java del proyecto. En una terminal, dentro de la carpeta del proyecto, ejecuta:</div>
          <pre className="mb-3" style={{ background: 'var(--bg-panel-2)', padding: 12, borderRadius: 8 }}>npm run dev:all</pre>
          <div className="feature-note mb-3">(Requiere JDK 17 o superior. <code>npm run dev:all</code> arranca Java y la web a la vez.)</div>
          <button className="btn btn-red btn-sm" onClick={() => setReintento((n) => n + 1)}>Reintentar</button>
        </div>
      </section>
    )
  }
  if (!B) return <section><div className="topline"><h1 className="h4 mb-0">Recomendaciones IA</h1></div><div className="card-glass">Cargando modelos…</div></section>

  const cli = C[cid] || C[0]
  const filas = fuente === 'registrados'
    ? registrados.filter((u) => !q.trim() || [u.nombre, u.email, u.dni].some((v) => (v || '').toLowerCase().includes(q.trim().toLowerCase())))
        .map((u) => ({ key: u.id, titulo: u.nombre, sub: u.email, perfil: perfilDe(u.id, C.length) }))
    : C.filter((x) => (rg < 0 || x.rg === rg) && (!q || String(x.id).includes(q)))
        .slice(0, 150).map((x) => ({ key: x.id, titulo: `Conductor #${x.id}`, sub: `${R[x.rg]} · score ${x.score}`, perfil: x.id }))
  const elegir = (f) => { setCid(f.perfil); setEtiqueta(f.titulo); setAid(-1) }
  const selA = (i) => setAid(i)
  const a = CL ? A[CL.sel] : null
  const E = B.evidencia

  // -------- Pestañas --------
  const vCliente = () => (
    <>
      <div className="row g-3 mb-3">
        <div className="col-lg-5">
          <div className="card-glass h-100">
            <h2 className="h6">1 · Selecciona un cliente</h2>
            <div className="d-flex gap-2 flex-wrap mb-2">
              <button className={'btn btn-sm ' + (fuente === 'registrados' ? 'btn-red' : 'btn-outline-soft')} onClick={() => setFuente('registrados')}>Clientes registrados ({registrados.length})</button>
              <button className={'btn btn-sm ' + (fuente === 'flota' ? 'btn-red' : 'btn-outline-soft')} onClick={() => setFuente('flota')}>Flota simulada ({C.length})</button>
            </div>
            <input className="form-control form-control-sm" placeholder={fuente === 'registrados' ? 'Buscar nombre, correo o DNI…' : 'Buscar por ID…'} value={q} onChange={(e) => setQ(e.target.value)} />
            {fuente === 'flota' && (
              <div className="mt-2 d-flex gap-1 flex-wrap">
                <span className={'pill-tag ' + (rg < 0 ? 'ok' : '')} style={{ cursor: 'pointer' }} onClick={() => setRg(-1)}>Todos</span>
                {R.map((r, i) => <span key={r} className={'pill-tag ' + (rg === i ? 'ok' : '')} style={{ cursor: 'pointer' }} onClick={() => setRg(i)}>{r}</span>)}
              </div>
            )}
            <div className="reco-lst">
              {filas.length === 0 && <div className="empty-state p-3">Aún no hay clientes registrados. Usa la flota simulada.</div>}
              {filas.map((f) => (
                <div key={f.key} className={'reco-it' + (f.perfil === cid && f.titulo === etiqueta ? ' on' : '')} onClick={() => elegir(f)}>
                  <span>{f.titulo}</span><span className="feature-note">{f.sub}</span>
                </div>
              ))}
            </div>
            {fuente === 'registrados' && <div className="feature-note mt-2">Cada cliente se vincula a un perfil de conductor del modelo hasta conectar su telemetría real.</div>}
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-glass h-100">
            <h2 className="h6">2 · Perfil de IA {etiqueta ? `de ${etiqueta}` : `· conductor #${cli.id}`}</h2>
            <div className="row g-2 mb-2">
              <Stat label="Score" value={cli.score} /><Stat label="Edad · exp." value={`${cli.edad} · ${cli.exp}a`} /><Stat label="Km / semana" value={cli.km} /><Stat label="Riesgo dominante" value={R[cli.rg]} cls="bad" />
            </div>
            <div className="feature-note mb-1">Alertas detectadas por cámara IA / escáner</div>
            {cli.al.map((v, i) => <Barra key={i} etiqueta={R[i]} v={v} max={25} otro={i !== cli.rg} txt={v} />)}
          </div>
        </div>
      </div>
      {!CL && <div className="card-glass feature-note">Calculando recomendaciones en Java…</div>}
      {CL && (
        <div className="row g-3">
          <div className="col-lg-5">
            <div className="card-glass h-100">
              <h2 className="h6">3 · Recomendaciones (calculadas en Java)</h2>
              <div className="feature-note">Propuesto: Híbrido IA (colaborativo + contenido + árbol)</div>
              {CL.prop.map((p) => <Rec key={'p' + p[0]} p={p} A={A} sel={CL.sel} onSel={selA} t="IA" />)}
              <div className="feature-note mt-3">Sistema actual (popularidad)</div>
              {CL.act.map((p) => <Rec key={'a' + p[0]} p={p} A={A} sel={CL.sel} onSel={selA} t="actual" />)}
              <div className="feature-note mt-2">Toca una acción para ver su ruta en el árbol y su lugar en el catálogo.</div>
            </div>
          </div>
          <div className="col-lg-7">
            <div className="card-glass h-100">
              <h2 className="h6">4 · Árbol de decisión · profundidad {depth}</h2>
              <label className="feature-note d-block mb-2">Profundidad <input type="range" min="2" max="6" value={depth} onChange={(e) => setDepth(+e.target.value)} /></label>
              <div className="mb-2">Ruta para <b>{a.n}</b>: calificación esperada <b style={{ color: 'var(--green)' }}>{f2(CL.pred)}</b> / 5</div>
              <ul className="feature-note">
                {CL.ruta.map((r, i) => <li key={i}>{B.features[r[0]]} = <b>{fmt(r[1])}</b> {r[2] ? '≤' : '>'} {fmt(r[3])}</li>)}
              </ul>
              <div style={{ maxHeight: 420, overflow: 'auto' }}><Nodo n={CL.arbol} feats={B.features} /></div>
            </div>
          </div>
        </div>
      )}
    </>
  )

  const vCatalogo = () => CL && (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card-glass h-100">
          <h2 className="h6">Catálogo jerárquico (funciones recursivas)</h2>
          <div className="feature-note mb-2">Cliente activo: <b>{etiqueta || `#${cli.id}`}</b> ({R[cli.rg]}). Totales por rama calculados recursivamente.</div>
          <div className="row g-2 mb-2">
            <Stat label="Acciones" value={contar(cat)} /><Stat label="Niveles" value={profundidad(cat)} /><Stat label="Costo total" value={`S/${costoTotal(cat)}`} /><Stat label="Minutos" value={minutos(cat)} />
          </div>
          <Rama n={cat} ctx={{ sel: CL.sel, recs: CL.prop.map((p) => p[0]), media: B.media, onSel: selA }} />
        </div>
      </div>
      <div className="col-lg-5">
        <div className="card-glass h-100">
          <h2 className="h6">Detalle de la acción</h2>
          <div className="fw-semibold">{a.n}</div>
          <div className="feature-note mb-2">{a.cat} › {a.sub}</div>
          <div>Ataca: <b>{R[a.rg]}</b> · {a.dur} min · S/{a.costo} · intensidad {a.int}/5</div>
          <div>Calificación media global: <b>{f2(B.media[a.id])}</b></div>
          <div className="mb-2">Para este cliente el árbol predice <b style={{ color: 'var(--green)' }}>{f2(CL.pred)}</b> {a.rg === cli.rg ? '(ataca su riesgo dominante ✔)' : '(no ataca su riesgo dominante)'}</div>
          <button className="btn btn-outline-soft btn-sm mb-3" onClick={() => setTab('cliente')}>Ver ruta en el árbol</button>
          <div className="feature-note">Ranking de acciones para este cliente según el árbol</div>
          {CL.rank.map(([i, v]) => <div key={i} className="list-row"><span>{A[i].n}</span><b>{f2(v)}</b></div>)}
        </div>
      </div>
    </div>
  )

  const vDatos = () => {
    const mx = Math.max(...B.dist), p = B.patron, nI = B.dist.reduce((s, v) => s + v, 0)
    return (
      <div className="row g-3">
        <div className="col-lg-6">
          <div className="card-glass h-100">
            <h2 className="h6">Tipos de datos (ficticios, reproducibles)</h2>
            <div className="table-scroll"><table className="data-table">
              <thead><tr><th>Conjunto</th><th>Registros</th><th>Campos</th></tr></thead>
              <tbody>
                <tr><td>Conductores</td><td>{C.length}</td><td>edad, experiencia, km/sem · score · alertas ×4 · riesgo</td></tr>
                <tr><td>Acciones</td><td>{A.length}</td><td>nombre, categoría, subcat., riesgo · duración, costo, intensidad</td></tr>
                <tr><td>Interacciones</td><td>{nI}</td><td>conductor, acción, calificación 1–5, minutos de uso</td></tr>
              </tbody>
            </table></div>
            <div className="feature-note my-2">Densidad de la matriz: {(100 * nI / (C.length * A.length)).toFixed(1)} %. Equivalencia: usuario→conductor, película→acción, género→riesgo.</div>
            <div className="feature-note">Distribución de calificaciones</div>
            {B.dist.map((d, i) => <Barra key={i} etiqueta={`${i + 1} ★`} v={d} max={mx} txt={d} ancho={60} />)}
          </div>
        </div>
        <div className="col-lg-6">
          <div className="card-glass h-100">
            <h2 className="h6">Patrón clave detectado</h2>
            <div className="row g-2">
              <Stat label={`Acción ataca su riesgo (n=${p[2]})`} value={f2(p[0])} cls="ok" /><Stat label={`Resto (n=${p[3]})`} value={f2(p[1])} cls="bad" />
            </div>
            <div className="feature-note my-2">Los conductores valoran +{f2(p[0] - p[1])} puntos las acciones alineadas con su riesgo dominante: es la señal que aprenden el árbol, el contenido y el híbrido.</div>
            <div className="feature-note">Matriz de correlación (Pearson)</div>
            <div className="table-scroll"><table className="reco-hm">
              <thead><tr><th />{VARS.map((v) => <th key={v} className="feature-note">{v}</th>)}</tr></thead>
              <tbody>{B.corr.map((r, i) => <tr key={i}><th className="feature-note">{VARS[i]}</th>{r.map((v, j) => <td key={j} style={{ background: corColor(v) }}>{v.toFixed(2)}</td>)}</tr>)}</tbody>
            </table></div>
          </div>
        </div>
      </div>
    )
  }

  const vModelos = () => {
    const M = E.modelos, mx = Math.max(...M.map((m) => m.rmse)), cp = E.comparacion, N = Math.max(...E.rendimiento.map((r) => r.conductores))
    const comp = [['Satisfacción (1–5)', cp.satisfaccionActual, cp.satisfaccionPropuesto, 5], ['Minutos de uso', cp.minutosActual, cp.minutosPropuesto, 40], ['CSAT %', cp.csatActual, cp.csatPropuesto, 100], ['Relevancia (1–5)', cp.relevanciaActual, cp.relevanciaPropuesto, 5]]
    return (
      <div className="row g-3">
        <div className="col-lg-6"><div className="card-glass h-100">
          <h2 className="h6">Rendimiento (validación cruzada 5-fold)</h2>
          <div className="table-scroll"><table className="data-table">
            <thead><tr><th>Modelo</th><th>RMSE ± sd</th><th>MAE</th><th>Precisión@2</th></tr></thead>
            <tbody>{M.map((m) => <tr key={m.nombre}><td>{m.nombre}</td><td>{m.rmse.toFixed(3)} ± {m.rmseSd.toFixed(3)}</td><td>{m.mae.toFixed(3)}</td><td>{(m.precision2 * 100).toFixed(1)}%</td></tr>)}</tbody>
          </table></div>
          <div className="mt-2">{M.map((m) => <Barra key={m.nombre} etiqueta={m.nombre.split(' (')[0]} v={m.rmse} max={mx} otro={m.nombre.startsWith('Actual')} ancho={170} />)}</div>
          <div className="feature-note">RMSE menor = mejor. El árbol reduce el error {(100 * (1 - M[3].rmse / M[0].rmse)).toFixed(0)} % frente al sistema actual.</div>
        </div></div>
        <div className="col-lg-6"><div className="card-glass h-100">
          <h2 className="h6">Validación en vivo (servidor Java)</h2>
          <label className="feature-note d-block mb-2">Profundidad del árbol: <b>{depth}</b> <input type="range" min="2" max="6" value={depth} onChange={(e) => setDepth(+e.target.value)} /></label>
          {CV ? <div className="row g-2"><Stat label={`RMSE árbol ± ${f2(CV.sd)}`} value={f2(CV.tree)} cls="ok" /><Stat label="RMSE sistema actual" value={f2(CV.base)} /></div> : <div className="feature-note">Validando…</div>}
          <h2 className="h6 mt-3">Pruebas de rendimiento (ms, {N} conductores)</h2>
          <div className="table-scroll"><table className="data-table">
            <thead><tr><th>Modelo</th><th>Entrenar</th><th>Recomendar</th></tr></thead>
            <tbody>{E.rendimiento.filter((r) => r.conductores === N).map((r) => <tr key={r.modelo}><td>{r.modelo}</td><td>{r.entrenarMs.toFixed(2)}</td><td>{r.recomendarMs.toFixed(3)}</td></tr>)}</tbody>
          </table></div>
        </div></div>
        <div className="col-12"><div className="card-glass">
          <h2 className="h6">Sistema actual vs propuesto</h2>
          <div className="row g-3">{comp.map(([n, x, y, t]) => (
            <div className="col-md-6" key={n}>
              <div className="fw-semibold">{n} <span style={{ color: 'var(--green)' }}>+{(100 * (y / x - 1)).toFixed(0)} %</span></div>
              <Barra etiqueta="Actual" v={x} max={t} otro ancho={80} /><Barra etiqueta="Propuesto" v={y} max={t} ancho={80} />
            </div>))}
          </div>
        </div></div>
      </div>
    )
  }

  const enviarEncuesta = async (e) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const b = new URLSearchParams()
    ;[0, 1, 2, 3].forEach((i) => b.set('p' + i, fd.get('p' + i)))
    await api('/api/encuesta', { method: 'POST', body: b })
    setTick((t) => t + 1)
  }
  const vEvidencias = () => (
    <>
      <div className="row g-3 mb-3">
        <div className="col-lg-6"><div className="card-glass h-100">
          <h2 className="h6">Encuesta de satisfacción {etiqueta ? `· ${etiqueta}` : ''}</h2>
          <form onSubmit={enviarEncuesta}>
            {['P1 · Satisfacción general (1–5)', 'P2 · Relevancia de la recomendación (1–5)', 'P3 · Esfuerzo para aplicarla (1–5)'].map((t, i) => (
              <label key={i} className="d-block mb-2 feature-note">{t}
                <select name={'p' + i} className="form-select form-select-sm" defaultValue="5">{[5, 4, 3, 2, 1].map((v) => <option key={v}>{v}</option>)}</select></label>))}
            <label className="d-block mb-2 feature-note">P4 · ¿Nos recomendarías? (0–10)<input name="p3" type="number" min="0" max="10" defaultValue="9" className="form-control form-control-sm" /></label>
            <button className="btn btn-red btn-sm" type="submit">Registrar respuesta</button>
          </form>
          {EN && <div className="mt-3"><b>{EN.n}</b> respuestas · CSAT <b>{Math.round(EN.csat)} %</b> · NPS <b>{Math.round(EN.nps)}</b>
            <div className="feature-note">{EN.fuente === 'oracle' ? 'Guardadas en Oracle' : 'Guardadas en memoria (sin Oracle)'}</div>
            <div className="feature-note">Línea base simulada: CSAT {E.comparacion.csatActual.toFixed(0)} % → {E.comparacion.csatPropuesto.toFixed(0)} %</div></div>}
        </div></div>
        <div className="col-lg-6"><div className="card-glass h-100">
          <h2 className="h6">Infraestructura y costos (calculados en Java)</h2>
          <label className="feature-note d-block mb-2">Conductores de la flota: <b>{nFlota}</b><input type="range" min="100" max="5000" step="100" value={nFlota} onChange={(e) => setNFlota(+e.target.value)} style={{ width: '100%' }} /></label>
          {CO && <>
            <div className="table-scroll"><table className="data-table">
              <thead><tr><th>Componente</th><th>Referencia</th><th>S/ / mes</th></tr></thead>
              <tbody>{CO.filas.map((f) => <tr key={f[0]}><td>{f[0]}</td><td>{f[1]}</td><td>{f[2]}</td></tr>)}</tbody>
            </table></div>
            <div className="mt-2"><b>Mantenimiento:</b> S/{CO.mes}/mes · <b>Implementación única:</b> S/{CO.imp.toLocaleString()} · <b>Año 1:</b> S/{CO.anio1.toLocaleString()}</div>
            <div className="feature-note">Cifras referenciales; reentrenamiento semanal por lotes, sin GPU. Se despliega en cualquier VPS con JDK 17+.</div></>}
        </div></div>
      </div>
      <div className="card-glass">
        <h2 className="h6">Casos de éxito en plataformas (reportados públicamente)</h2>
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Plataforma</th><th>Técnica</th><th>Resultado reportado</th></tr></thead>
          <tbody>
            <tr><td>Netflix</td><td>Filtrado colaborativo + contenido (Netflix Prize)</td><td>Gran parte del consumo viene de recomendaciones</td></tr>
            <tr><td>Spotify</td><td>Discover Weekly (colaborativo + NLP)</td><td>Mayor descubrimiento y retención</td></tr>
            <tr><td>YouTube</td><td>Redes profundas para candidatos y ranking</td><td>Mayoría del tiempo de visualización guiado por recomendación</td></tr>
            <tr><td>Amazon</td><td>Item-to-item</td><td>Porcentaje relevante de ventas atribuido</td></tr>
          </tbody>
        </table></div>
        <div className="feature-note mt-2">Verifica las cifras exactas en los blogs y papers de cada compañía antes de citarlas.</div>
      </div>
    </>
  )

  const VISTAS = { cliente: vCliente, catalogo: vCatalogo, datos: vDatos, modelos: vModelos, evidencias: vEvidencias }
  return (
    <section>
      <div className="topline">
        <div>
          <h1 className="h4 mb-0">Recomendaciones IA · árbol de decisión</h1>
          <div className="eyebrow-sub">Acciones de seguridad recomendadas a cada cliente. Motor 100 % Java: filtrado colaborativo, contenido, árbol de decisión y validación cruzada.</div>
        </div>
      </div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {VISTAS[tab]()}
    </section>
  )
}

function Rec({ p, A, sel, onSel, t }) {
  const a = A[p[0]]
  return (
    <div className={'reco-rec' + (sel === a.id ? ' on' : '')} onClick={() => onSel(a.id)}>
      <b>{a.n}</b><div className="feature-note">{a.cat} / {a.sub} · {a.dur} min</div>
      <div>Puntaje {t}: <b>{f2(p[1])}</b> · Árbol: <b>{f2(p[2])}</b></div>
    </div>
  )
}
