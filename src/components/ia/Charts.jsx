// Gráficos SVG livianos (sin librerías extra) que siguen el tema claro/oscuro.
const W = 560, H = 290, M = { l: 46, r: 14, t: 14, b: 36 }

const nice = (min, max, n = 5) => {
  if (min === max) { min -= 1; max += 1 }
  const step = Math.pow(10, Math.floor(Math.log10((max - min) / n)))
  const err = ((max - min) / n) / step
  const s = (err >= 5 ? 10 : err >= 2.5 ? 5 : err >= 1.2 ? 2 : 1) * step
  const lo = Math.floor(min / s) * s, hi = Math.ceil(max / s) * s
  const ticks = []
  for (let v = lo; v <= hi + s / 2; v += s) ticks.push(+v.toFixed(6))
  return { lo, hi, ticks }
}

/** Dispersión / líneas. series: [{ puntos:[[x,y]], color, nombre, linea?, radio? }]  rectas: [{x1,y1,x2,y2,color,dash}] */
export function Plot({ series = [], rectas = [], xLabel, yLabel, height = H, marcas = [] }) {
  const all = [...series.flatMap((s) => s.puntos), ...rectas.flatMap((r) => [[r.x1, r.y1], [r.x2, r.y2]]), ...marcas.map((m) => [m.x, m.y])]
  if (!all.length) return <div className="empty-state">Sin datos para graficar.</div>
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1])
  const X = nice(Math.min(...xs), Math.max(...xs)), Y = nice(Math.min(...ys), Math.max(...ys))
  const sx = (v) => M.l + ((v - X.lo) / (X.hi - X.lo)) * (W - M.l - M.r)
  const sy = (v) => H - M.b - ((v - Y.lo) / (Y.hi - Y.lo)) * (H - M.t - M.b)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height, display: 'block' }} role="img">
      {Y.ticks.map((t) => (
        <g key={'y' + t}>
          <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} stroke="var(--line)" />
          <text x={M.l - 6} y={sy(t) + 3} textAnchor="end" fontSize="10" fill="var(--text-dim)">{t}</text>
        </g>
      ))}
      {X.ticks.map((t) => (
        <text key={'x' + t} x={sx(t)} y={H - M.b + 14} textAnchor="middle" fontSize="10" fill="var(--text-dim)">{t}</text>
      ))}
      <text x={(W + M.l) / 2} y={H - 4} textAnchor="middle" fontSize="10.5" fill="var(--text-dim)">{xLabel}</text>
      <text transform={`translate(11 ${(H - M.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize="10.5" fill="var(--text-dim)">{yLabel}</text>
      {rectas.map((r, i) => (
        <line key={i} x1={sx(r.x1)} y1={sy(r.y1)} x2={sx(r.x2)} y2={sy(r.y2)} stroke={r.color || 'var(--text)'} strokeWidth="2" strokeDasharray={r.dash} />
      ))}
      {series.map((s, i) => (
        <g key={i}>
          {s.linea && <polyline fill="none" stroke={s.color} strokeWidth="2" points={s.puntos.map((p) => `${sx(p[0])},${sy(p[1])}`).join(' ')} />}
          {!s.sinPuntos && s.puntos.map((p, j) => <circle key={j} cx={sx(p[0])} cy={sy(p[1])} r={s.radio || 3.6} fill={s.color} fillOpacity=".85" />)}
        </g>
      ))}
      {marcas.map((m, i) => (
        <g key={i}>
          <circle cx={sx(m.x)} cy={sy(m.y)} r="7" fill={m.color || 'var(--green)'} stroke="var(--bg-panel)" strokeWidth="2" />
          {m.texto && <text x={sx(m.x)} y={sy(m.y) - 12} textAnchor="middle" fontSize="11" fontWeight="700" fill={m.color || 'var(--green)'}>{m.texto}</text>}
        </g>
      ))}
    </svg>
  )
}

export function Leyenda({ items }) {
  return (
    <div className="d-flex flex-wrap gap-3 mt-1" style={{ fontSize: 12, color: 'var(--text-dim)' }}>
      {items.map((it) => (
        <span key={it.nombre}><span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: it.color, marginRight: 5 }} />{it.nombre}</span>
      ))}
    </div>
  )
}

/** Barras horizontales: items [{label, valor, color, nota}] */
export function Barras({ items, max }) {
  const m = max ?? Math.max(...items.map((i) => i.valor), 1)
  return (
    <div className="d-flex flex-column gap-2">
      {items.map((it) => (
        <div key={it.label}>
          <div className="d-flex justify-content-between" style={{ fontSize: 12.5 }}>
            <span>{it.label}</span><span style={{ color: 'var(--text-dim)' }}>{it.nota ?? it.valor}</span>
          </div>
          <div style={{ height: 8, borderRadius: 6, background: 'var(--track)', overflow: 'hidden' }}>
            <div style={{ width: `${Math.max(2, (it.valor / m) * 100)}%`, height: '100%', background: it.color || 'var(--red)', borderRadius: 6, transition: 'width .5s' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Histograma: bins [{desde,hasta,n}] */
export function Histograma({ bins, color = 'var(--red)', media }) {
  if (!bins.length) return <div className="empty-state">Sin datos.</div>
  const max = Math.max(...bins.map((b) => b.n), 1)
  const bw = (W - M.l - M.r) / bins.length
  const lo = bins[0].desde, hi = bins[bins.length - 1].hasta
  return (
    <svg viewBox={`0 0 ${W} 220`} style={{ width: '100%', display: 'block' }}>
      {bins.map((b, i) => {
        const h = (b.n / max) * 160
        return (
          <g key={i}>
            <rect x={M.l + i * bw + 2} y={184 - h} width={bw - 4} height={h} rx="3" fill={color} fillOpacity=".8" />
            <text x={M.l + i * bw + bw / 2} y={180 - h} textAnchor="middle" fontSize="10" fill="var(--text-dim)">{b.n || ''}</text>
            <text x={M.l + i * bw + bw / 2} y="200" textAnchor="middle" fontSize="9.5" fill="var(--text-dim)">{Math.round(b.desde)}</text>
          </g>
        )
      })}
      {media != null && hi > lo && (
        <g>
          <line x1={M.l + ((media - lo) / (hi - lo)) * (W - M.l - M.r)} x2={M.l + ((media - lo) / (hi - lo)) * (W - M.l - M.r)} y1="14" y2="184" stroke="var(--amber)" strokeWidth="2" strokeDasharray="5 4" />
          <text x={M.l + ((media - lo) / (hi - lo)) * (W - M.l - M.r) + 4} y="22" fontSize="10.5" fill="var(--amber)" fontWeight="700">media</text>
        </g>
      )}
    </svg>
  )
}

/** Matriz coloreada (correlación): valores -1..1 */
export function MatrizCalor({ etiquetas, matriz, decimales = 2 }) {
  const color = (v) => {
    const a = Math.min(1, Math.abs(v))
    return v >= 0 ? `color-mix(in srgb, var(--red) ${Math.round(a * 70)}%, transparent)` : `color-mix(in srgb, var(--green) ${Math.round(a * 70)}%, transparent)`
  }
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'separate', borderSpacing: 3, fontSize: 11.5, minWidth: 420 }}>
        <thead>
          <tr><th></th>{etiquetas.map((e) => <th key={e} style={{ fontWeight: 600, color: 'var(--text-dim)', padding: '2px 4px', textAlign: 'center' }}>{e}</th>)}</tr>
        </thead>
        <tbody>
          {matriz.map((f, i) => (
            <tr key={i}>
              <th style={{ fontWeight: 600, color: 'var(--text-dim)', paddingRight: 6, whiteSpace: 'nowrap' }}>{etiquetas[i]}</th>
              {f.map((v, j) => <td key={j} style={{ background: color(v), textAlign: 'center', padding: '6px 4px', borderRadius: 6, minWidth: 48 }}>{v.toFixed(decimales)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Tabla de números de una matriz pequeña */
export function MatrizNumeros({ M: matriz, decimales = 2 }) {
  return (
    <div className="d-inline-flex align-items-center" style={{ fontFamily: 'monospace', fontSize: 13 }}>
      <span style={{ fontSize: 40, lineHeight: 1, color: 'var(--text-dim)' }}>[</span>
      <table style={{ borderCollapse: 'separate', borderSpacing: '6px 2px' }}>
        <tbody>{matriz.map((f, i) => <tr key={i}>{f.map((v, j) => <td key={j} style={{ textAlign: 'right' }}>{Number(v).toFixed(decimales)}</td>)}</tr>)}</tbody>
      </table>
      <span style={{ fontSize: 40, lineHeight: 1, color: 'var(--text-dim)' }}>]</span>
    </div>
  )
}
