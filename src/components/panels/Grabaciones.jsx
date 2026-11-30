import { useEffect, useRef, useState } from 'react'
import { IcWarning, IcExpand } from '../Icons.jsx'
import * as clipsDb from '../../lib/clipsDb.js'

const REASON_LABEL = {
  sleep: 'Somnolencia',
  away: 'Distracción',
  tired: 'Cansancio',
  noface: 'Sin rostro',
  manual: 'Guardado manual',
  rec: 'Grabación manual',
}
const REASON_TONE = {
  sleep: 'bad', away: 'bad', tired: 'warn', noface: 'warn', manual: 'ok', rec: 'ok',
}

function fmtBytes(n) {
  if (!n) return '0 MB'
  const mb = n / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(n / 1024).toFixed(0)} KB`
}
function fmtDayLabel(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const today = new Date()
  const isToday = date.toDateString() === today.toDateString()
  const yest = new Date(today); yest.setDate(today.getDate() - 1)
  if (isToday) return 'Hoy'
  if (date.toDateString() === yest.toDateString()) return 'Ayer'
  return date.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
}
function fmtTime(ms) {
  return new Date(ms).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
}
function fmtDuration(ms) {
  const s = Math.round(ms / 1000)
  return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60}s` : `${s}s`
}

/** Reproductor que encadena varios segmentos de video como si fueran uno solo. */
function ClipPlayer({ clipId, onClose }) {
  const videoRef = useRef(null)
  const urlsRef = useRef([])
  const [urls, setUrls] = useState(null)
  const [idx, setIdx] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    clipsDb.getClipBlobs(clipId).then((blobs) => {
      if (cancelled) return
      if (!blobs.length) { setError('No se encontró el video de este clip.'); return }
      const created = blobs.map((b) => URL.createObjectURL(b))
      urlsRef.current = created
      setUrls(created)
    }).catch(() => !cancelled && setError('No se pudo cargar el video.'))
    return () => {
      cancelled = true
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [clipId])

  useEffect(() => {
    if (urls && videoRef.current) {
      videoRef.current.src = urls[idx]
      videoRef.current.play().catch(() => {})
    }
  }, [urls, idx])

  const handleEnded = () => {
    if (urls && idx < urls.length - 1) setIdx((i) => i + 1)
  }

  return (
    <div className="card-glass p-0 overflow-hidden mb-3">
      <div className="d-flex justify-content-between align-items-center px-3 py-2" style={{ borderBottom: '1px solid var(--line)' }}>
        <strong style={{ fontSize: 14 }}>Reproduciendo clip{urls ? ` · parte ${idx + 1}/${urls.length}` : ''}</strong>
        <button className="btn btn-outline-soft btn-sm" onClick={onClose}>Cerrar</button>
      </div>
      <div className="cam-wrap">
        {error && (
          <div className="cam-empty"><IcWarning /><div>{error}</div></div>
        )}
        {!error && (
          <video ref={videoRef} controls autoPlay playsInline onEnded={handleEnded} style={{ width: '100%', height: '100%', background: '#000' }} />
        )}
      </div>
    </div>
  )
}

/** Vista de grabaciones del conductor, organizadas por día (estilo dashcam). */
export default function Grabaciones({ uid, refreshKey }) {
  const [days, setDays] = useState(null)
  const [selectedDay, setSelectedDay] = useState(null)
  const [clips, setClips] = useState([])
  const [playingId, setPlayingId] = useState(null)
  const [usage, setUsage] = useState(0)
  const [busy, setBusy] = useState(false)

  async function loadDays() {
    if (!uid) return
    const [d, u] = await Promise.all([clipsDb.listDays(uid), clipsDb.getUsageBytes(uid)])
    setDays(d)
    setUsage(u)
  }
  async function loadClips(dayKey) {
    if (!uid) return
    setClips(await clipsDb.listClipsForDay(uid, dayKey))
  }

  useEffect(() => { loadDays() }, [uid, refreshKey])
  useEffect(() => { if (selectedDay) loadClips(selectedDay) }, [selectedDay, refreshKey])

  const usagePct = Math.min(100, Math.round((usage / clipsDb.RETENTION_MAX_BYTES) * 100))

  const handleDeleteDay = async (dayKey) => {
    if (!window.confirm('¿Borrar todos los clips de este día? No se puede deshacer.')) return
    setBusy(true)
    await clipsDb.deleteDay(uid, dayKey)
    setBusy(false)
    setSelectedDay(null)
    loadDays()
  }
  const handleDeleteClip = async (id) => {
    if (!window.confirm('¿Borrar este clip? No se puede deshacer.')) return
    setBusy(true)
    if (playingId === id) setPlayingId(null)
    await clipsDb.deleteClip(uid, id)
    setBusy(false)
    loadClips(selectedDay)
    loadDays()
  }

  if (days === null) {
    return <div className="feature-note px-1">Cargando grabaciones…</div>
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <strong style={{ fontSize: 14 }}>
          {selectedDay ? fmtDayLabel(selectedDay) : 'Grabaciones por día'}
        </strong>
        <div className="d-flex align-items-center gap-2">
          <span className="pill-tag">{fmtBytes(usage)} de {fmtBytes(clipsDb.RETENTION_MAX_BYTES)} · {usagePct}%</span>
          {selectedDay && (
            <button className="btn btn-outline-soft btn-sm" onClick={() => { setSelectedDay(null); setPlayingId(null) }}>← Días</button>
          )}
        </div>
      </div>

      {playingId && <ClipPlayer clipId={playingId} onClose={() => setPlayingId(null)} />}

      {!selectedDay && (
        days.length === 0 ? (
          <div className="empty-state">
            Aún no hay clips guardados. Se guardan automáticamente cuando salta una alerta
            (somnolencia, distracción, riesgo en la vía), al pulsar "Guardar este momento" o con "Grabar".
          </div>
        ) : (
          <div className="card-glass">
            {days.map((d) => (
              <div key={d.dayKey} className="list-row">
                <div>
                  <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{fmtDayLabel(d.dayKey)}</div>
                  <div className="feature-note">{d.count} clip{d.count === 1 ? '' : 's'} · {fmtBytes(d.sizeBytes)}</div>
                </div>
                <div className="d-flex gap-2">
                  <button className="btn btn-outline-soft btn-sm" onClick={() => setSelectedDay(d.dayKey)}>Ver</button>
                  <button className="btn btn-outline-soft btn-sm" disabled={busy} onClick={() => handleDeleteDay(d.dayKey)}>Borrar día</button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {selectedDay && (
        clips.length === 0 ? (
          <div className="empty-state">Este día ya no tiene clips.</div>
        ) : (
          <div className="card-glass">
            {clips.map((c) => (
              <div key={c.id} className="list-row">
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {fmtTime(c.startedAt)} · <span className={'pill-tag ' + (REASON_TONE[c.reason] || '')}>{c.reasonLabel || REASON_LABEL[c.reason] || c.reason}</span>
                  </div>
                  <div className="feature-note">{c.source === 'via' ? 'Vía' : 'Conductor'} · {fmtDuration(c.durationMs)} · {fmtBytes(c.sizeBytes)}</div>
                </div>
                <div className="d-flex gap-2">
                  <button className="btn btn-red btn-sm" onClick={() => setPlayingId(c.id)}><IcExpand style={{ width: 14, height: 14 }} /> Reproducir</button>
                  <button className="btn btn-outline-soft btn-sm" disabled={busy} onClick={() => handleDeleteClip(c.id)}>Borrar</button>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  )
}
