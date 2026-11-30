// Almacén de clips de la grabación del conductor (estilo dashcam).
// Usa IndexedDB (no localStorage: los videos pesan demasiado). Se separan
// los METADATOS (livianos, para listar días/clips rápido) de los BLOBS de
// video (pesados, solo se leen cuando el usuario reproduce o borra), para
// no cargar todo el video en memoria solo por mostrar la lista.
//
// Política de retención por defecto (aprobada por el usuario):
//   - Máximo 7 días de antigüedad.
//   - Máximo ~500 MB en total por cuenta.
//   - Si se supera cualquiera de los dos límites, se borra primero el clip
//     más antiguo hasta volver a estar dentro del límite.
// Se aplica automáticamente cada vez que se guarda un clip nuevo.

const DB_NAME = 'vigia_dashcam'
const DB_VERSION = 1
const STORE_META = 'meta'
const STORE_BLOBS = 'blobs'
const STORE_USAGE = 'usage'

export const RETENTION_DAYS = 7
export const RETENTION_MAX_BYTES = 500 * 1024 * 1024 // 500 MB

let dbPromise = null

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Este navegador no soporta IndexedDB.'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_META)) {
        const meta = db.createObjectStore(STORE_META, { keyPath: 'id' })
        meta.createIndex('by_uid', 'uid', { unique: false })
        meta.createIndex('by_uid_day', ['uid', 'dayKey'], { unique: false })
        meta.createIndex('by_uid_started', ['uid', 'startedAt'], { unique: false })
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(STORE_USAGE)) {
        db.createObjectStore(STORE_USAGE, { keyPath: 'uid' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('No se pudo abrir la base de datos de video.'))
  })
  return dbPromise
}

function tx(db, stores, mode = 'readonly') {
  return db.transaction(stores, mode)
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function localDayKey(ms) {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export { localDayKey }

async function getUsage(db, uid) {
  const t = tx(db, [STORE_USAGE])
  const row = await reqToPromise(t.objectStore(STORE_USAGE).get(uid))
  return row || { uid, totalBytes: 0 }
}

async function setUsage(db, uid, totalBytes) {
  const t = tx(db, [STORE_USAGE], 'readwrite')
  t.objectStore(STORE_USAGE).put({ uid, totalBytes: Math.max(0, totalBytes) })
  await reqToPromise(t.objectStore(STORE_USAGE).get(uid)).catch(() => {})
}

/** Guarda un clip nuevo (metadatos + segmentos de video) y aplica la política de retención. */
export async function addClip(uid, { dayKey, startedAt, endedAt, reason, reasonLabel, source, blobs }) {
  const db = await openDb()
  const id = 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  const sizeBytes = blobs.reduce((s, b) => s + (b?.size || 0), 0)
  const day = dayKey || localDayKey(startedAt)

  const t = tx(db, [STORE_META, STORE_BLOBS, STORE_USAGE], 'readwrite')
  t.objectStore(STORE_META).add({
    id, uid, dayKey: day, startedAt, endedAt,
    durationMs: Math.max(0, endedAt - startedAt),
    reason, reasonLabel, source: source || 'conductor', sizeBytes, segmentCount: blobs.length,
  })
  t.objectStore(STORE_BLOBS).add({ id, blobs })
  const usage = await new Promise((resolve) => {
    const r = t.objectStore(STORE_USAGE).get(uid)
    r.onsuccess = () => resolve(r.result || { uid, totalBytes: 0 })
    r.onerror = () => resolve({ uid, totalBytes: 0 })
  })
  t.objectStore(STORE_USAGE).put({ uid, totalBytes: usage.totalBytes + sizeBytes })
  await new Promise((resolve, reject) => {
    t.oncomplete = resolve
    t.onerror = () => reject(t.error)
  })

  await pruneRetention(uid)
  return id
}

/** Lista los días con clips de un usuario, más reciente primero. */
export async function listDays(uid) {
  const db = await openDb()
  const t = tx(db, [STORE_META])
  const idx = t.objectStore(STORE_META).index('by_uid')
  const rows = await reqToPromise(idx.getAll(IDBKeyRange.only(uid)))
  const byDay = new Map()
  for (const r of rows) {
    const cur = byDay.get(r.dayKey) || { dayKey: r.dayKey, count: 0, sizeBytes: 0, lastAt: 0 }
    cur.count += 1
    cur.sizeBytes += r.sizeBytes
    cur.lastAt = Math.max(cur.lastAt, r.startedAt)
    byDay.set(r.dayKey, cur)
  }
  return Array.from(byDay.values()).sort((a, b) => b.dayKey.localeCompare(a.dayKey))
}

/** Lista los clips (solo metadatos) de un día concreto, más reciente primero. */
export async function listClipsForDay(uid, dayKey) {
  const db = await openDb()
  const t = tx(db, [STORE_META])
  const idx = t.objectStore(STORE_META).index('by_uid_day')
  const rows = await reqToPromise(idx.getAll(IDBKeyRange.only([uid, dayKey])))
  return rows.sort((a, b) => b.startedAt - a.startedAt)
}

/** Devuelve los blobs de video de un clip (solo al reproducir/exportar). */
export async function getClipBlobs(id) {
  const db = await openDb()
  const t = tx(db, [STORE_BLOBS])
  const row = await reqToPromise(t.objectStore(STORE_BLOBS).get(id))
  return row?.blobs || []
}

export async function deleteClip(uid, id) {
  const db = await openDb()
  const t = tx(db, [STORE_META, STORE_BLOBS, STORE_USAGE], 'readwrite')
  const meta = await new Promise((resolve) => {
    const r = t.objectStore(STORE_META).get(id)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => resolve(null)
  })
  t.objectStore(STORE_META).delete(id)
  t.objectStore(STORE_BLOBS).delete(id)
  if (meta) {
    const usage = await new Promise((resolve) => {
      const r = t.objectStore(STORE_USAGE).get(uid)
      r.onsuccess = () => resolve(r.result || { uid, totalBytes: 0 })
      r.onerror = () => resolve({ uid, totalBytes: 0 })
    })
    t.objectStore(STORE_USAGE).put({ uid, totalBytes: Math.max(0, usage.totalBytes - meta.sizeBytes) })
  }
  await new Promise((resolve, reject) => {
    t.oncomplete = resolve
    t.onerror = () => reject(t.error)
  })
}

export async function deleteDay(uid, dayKey) {
  const clips = await listClipsForDay(uid, dayKey)
  for (const c of clips) await deleteClip(uid, c.id)
}

export async function getUsageBytes(uid) {
  const db = await openDb()
  const usage = await getUsage(db, uid)
  return usage.totalBytes
}

/** Aplica el límite de días y de tamaño: borra lo más antiguo primero. */
export async function pruneRetention(uid, { maxDays = RETENTION_DAYS, maxBytes = RETENTION_MAX_BYTES } = {}) {
  const db = await openDb()
  const t = tx(db, [STORE_META])
  const idx = t.objectStore(STORE_META).index('by_uid_started')
  const rows = await reqToPromise(idx.getAll(IDBKeyRange.bound([uid, 0], [uid, Infinity])))
  rows.sort((a, b) => a.startedAt - b.startedAt) // más antiguo primero

  const cutoff = Date.now() - maxDays * 24 * 60 * 60 * 1000
  const toDelete = new Set()
  for (const r of rows) {
    if (r.startedAt < cutoff) toDelete.add(r.id)
  }

  let total = rows.reduce((s, r) => s + r.sizeBytes, 0)
  for (const r of rows) {
    if (toDelete.has(r.id)) total -= r.sizeBytes
  }
  for (const r of rows) {
    if (total <= maxBytes) break
    if (toDelete.has(r.id)) continue
    toDelete.add(r.id)
    total -= r.sizeBytes
  }

  for (const id of toDelete) {
    const row = rows.find((r) => r.id === id)
    if (row) await deleteClip(uid, id)
  }
  return toDelete.size
}
