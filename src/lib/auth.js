import { STAFF_CODE } from './config.js'
import { supabase, supabaseConfigurado } from './supabaseClient.js'

// Modo local (sin Supabase configurado): cuentas 100% en localStorage, tal
// como funcionaba este proyecto desde el principio.
//
// Modo Supabase (cuando config.js tiene tus datos reales): las cuentas y
// contraseñas viven de verdad en la nube (Supabase Auth + tabla
// "profiles"). Para que el resto de la app (que lee getUsers() de forma
// instantánea y sin "await" en varios lugares) no se rompa, guardamos
// además una COPIA (caché) de los perfiles en localStorage: se actualiza
// sola cada vez que alguien se registra, inicia sesión o edita su perfil.
// Esa copia es solo para que la pantalla responda al instante; los datos
// de verdad (la fuente de la verdad) siempre son los de Supabase.
const USERS_KEY = 'ds_users'
const SESSION_KEY = 'ds_session'

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

// SHA-256 con salt. Solo se usa en modo local (en modo Supabase, las
// contraseñas las maneja Supabase Auth, nunca pasan por aquí).
async function hash(text) {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  return 'f' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16)
}

export const getUsers = () => read(USERS_KEY, [])
const saveUsers = (users) => localStorage.setItem(USERS_KEY, JSON.stringify(users))

function guardarEnCache(user) {
  const users = getUsers()
  const i = users.findIndex((u) => u.id === user.id)
  if (i >= 0) users[i] = user
  else users.push(user)
  saveUsers(users)
  localStorage.setItem(SESSION_KEY, JSON.stringify(user.id))
}

export function getSessionId() {
  return read(SESSION_KEY, null)
}

// Lee la sesión guardada localmente, al instante (sin esperar a la nube).
// En modo Supabase esto puede estar un paso "desactualizado" hasta que
// sincronizarSesionSupabase() confirme con el servidor (ver App.jsx).
export function getSessionUser() {
  const id = getSessionId()
  return id ? getUsers().find((u) => u.id === id) || null : null
}

function filaAUsuario(row, emailRespaldo) {
  return {
    id: row.id,
    nombre: row.nombre || '',
    email: row.email || emailRespaldo || '',
    telefono: row.telefono || '',
    dni: row.dni || '',
    rol: row.rol === 'empleado' ? 'empleado' : 'cliente',
    creado: row.creado || new Date().toISOString(),
    ultimoAcceso: row.ultimo_acceso || new Date().toISOString(),
    dniVerificado: !!row.dni_verificado,
    dosPasos: !!row.dos_pasos,
  }
}

async function obtenerPerfilSupabase(id, emailRespaldo) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).single()
  if (error || !data) return null
  return filaAUsuario(data, emailRespaldo)
}

function traducirErrorSupabase(error) {
  const m = (error?.message || '').toLowerCase()
  if (m.includes('already registered') || m.includes('already exists')) return 'Ya existe una cuenta con ese correo.'
  if (m.includes('password') && m.includes('6')) return 'La contraseña debe tener al menos 6 caracteres.'
  if (m.includes('invalid') && m.includes('email')) return 'Escribe un correo válido.'
  if (m.includes('rate limit')) return 'Demasiados intentos seguidos. Espera un minuto e intenta de nuevo.'
  return error?.message || 'No se pudo completar la acción. Intenta de nuevo.'
}

// Sincroniza con la sesión REAL de Supabase (llamar una vez al cargar la
// app). Si ya no hay sesión válida en el servidor, limpia la caché local.
export async function sincronizarSesionSupabase() {
  if (!supabaseConfigurado()) return null
  const { data } = await supabase.auth.getSession()
  const sUser = data?.session?.user
  if (!sUser) {
    localStorage.removeItem(SESSION_KEY)
    return null
  }
  const perfil = await obtenerPerfilSupabase(sUser.id, sUser.email)
  if (perfil) guardarEnCache(perfil)
  return perfil
}

export async function register({ nombre, email, telefono, dni, password, rol, staffCode, dosPasos }) {
  const mail = email.trim().toLowerCase()
  if (!nombre.trim()) throw new Error('Escribe tu nombre completo.')
  if (!/^\S+@\S+\.\S+$/.test(mail)) throw new Error('Escribe un correo válido.')
  if (!/^\d{8}$/.test(dni.trim())) throw new Error('El DNI debe tener 8 dígitos.')
  if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.')
  if (rol === 'empleado' && staffCode.trim() !== STAFF_CODE) throw new Error('Código de empleado incorrecto.')
  const rolFinal = rol === 'empleado' ? 'empleado' : 'cliente'

  if (supabaseConfigurado()) {
    const { data, error } = await supabase.auth.signUp({
      email: mail,
      password,
      options: {
        data: {
          nombre: nombre.trim(),
          dni: dni.trim(),
          telefono: telefono.trim(),
          rol: rolFinal,
          dos_pasos: rolFinal !== 'empleado' && !!dosPasos,
        },
      },
    })
    if (error) throw new Error(traducirErrorSupabase(error))
    if (!data.user) throw new Error('Revisa tu correo para confirmar la cuenta antes de ingresar.')

    // Un disparador (trigger) en la base de datos crea la fila en "profiles"
    // automáticamente con estos datos (ver README_SUPABASE.md). Si por
    // timing todavía no corrió, probamos una vez más antes de rendirnos.
    let perfil = await obtenerPerfilSupabase(data.user.id, mail)
    if (!perfil) {
      await new Promise((r) => setTimeout(r, 500))
      perfil = await obtenerPerfilSupabase(data.user.id, mail)
    }
    if (!perfil) {
      perfil = {
        id: data.user.id, nombre: nombre.trim(), email: mail, telefono: telefono.trim(), dni: dni.trim(),
        rol: rolFinal, creado: new Date().toISOString(), ultimoAcceso: new Date().toISOString(),
        dniVerificado: false, dosPasos: rolFinal !== 'empleado' && !!dosPasos,
      }
    }
    guardarEnCache(perfil)
    return perfil
  }

  // --- Modo local (sin Supabase configurado) ---
  const users = getUsers()
  if (users.some((u) => u.email === mail)) throw new Error('Ya existe una cuenta con ese correo.')
  const salt = Math.random().toString(36).slice(2)
  const user = {
    id: 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    nombre: nombre.trim(), email: mail, telefono: telefono.trim(), dni: dni.trim(),
    rol: rolFinal, salt, passHash: await hash(salt + password),
    creado: new Date().toISOString(), ultimoAcceso: new Date().toISOString(),
    dniVerificado: false, dosPasos: rolFinal !== 'empleado' && !!dosPasos,
  }
  saveUsers([...users, user])
  localStorage.setItem(SESSION_KEY, JSON.stringify(user.id))
  return user
}

export async function login(email, password) {
  const mail = email.trim().toLowerCase()

  if (supabaseConfigurado()) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password })
    if (error) throw new Error('Correo o contraseña incorrectos.')
    const perfil = await obtenerPerfilSupabase(data.user.id, mail)
    if (!perfil) throw new Error('No se encontró tu perfil. Escríbenos si el problema sigue.')
    const actualizado = { ...perfil, ultimoAcceso: new Date().toISOString() }
    await supabase.from('profiles').update({ ultimo_acceso: actualizado.ultimoAcceso }).eq('id', perfil.id)
    guardarEnCache(actualizado)
    return actualizado
  }

  // --- Modo local ---
  const users = getUsers()
  const user = users.find((u) => u.email === mail)
  if (!user || user.passHash !== (await hash(user.salt + password))) {
    throw new Error('Correo o contraseña incorrectos.')
  }
  const updated = { ...user, ultimoAcceso: new Date().toISOString() }
  saveUsers(users.map((u) => (u.id === user.id ? updated : u)))
  localStorage.setItem(SESSION_KEY, JSON.stringify(user.id))
  return updated
}

export async function logout() {
  if (supabaseConfigurado()) {
    try { await supabase.auth.signOut() } catch { /* ya sin sesión, no pasa nada */ }
  }
  localStorage.removeItem(SESSION_KEY)
}

export async function updateUser(id, changes) {
  if (supabaseConfigurado()) {
    const cambiosDb = {}
    if ('nombre' in changes) cambiosDb.nombre = changes.nombre
    if ('telefono' in changes) cambiosDb.telefono = changes.telefono
    if ('dni' in changes) cambiosDb.dni = changes.dni
    if ('dosPasos' in changes) cambiosDb.dos_pasos = changes.dosPasos
    if ('dniVerificado' in changes) cambiosDb.dni_verificado = changes.dniVerificado
    if (Object.keys(cambiosDb).length) {
      const { error } = await supabase.from('profiles').update(cambiosDb).eq('id', id)
      if (error) throw new Error('No se pudo guardar en la nube: ' + error.message)
    }
  }
  const users = getUsers()
  const next = users.map((u) => (u.id === id ? { ...u, ...changes } : u))
  saveUsers(next)
  return next.find((u) => u.id === id) || null
}

export async function deleteUser(id) {
  if (supabaseConfigurado()) {
    // Por seguridad, el navegador no tiene permiso para borrar la cuenta de
    // acceso (auth.users) de otra persona — eso requiere privilegios de
    // administrador. Acá borramos su perfil (deja de aparecer en la app);
    // si además quieres borrar su acceso por completo, hazlo una vez desde
    // el panel de Supabase (Authentication > Users).
    await supabase.from('profiles').delete().eq('id', id)
  }
  saveUsers(getUsers().filter((u) => u.id !== id))
  Object.keys(localStorage).filter((k) => k.endsWith(':' + id)).forEach((k) => localStorage.removeItem(k))
}

// Lista completa de clientes desde la nube (para el panel de empleados).
// getUsers() por sí solo solo conoce las cuentas que pasaron por ESTE
// dispositivo; esto trae el padrón real desde Supabase.
export async function listarClientesSupabase() {
  if (!supabaseConfigurado()) return null
  const { data, error } = await supabase.from('profiles').select('*').eq('rol', 'cliente')
  if (error) throw new Error('No se pudo cargar la lista de clientes: ' + error.message)
  return (data || []).map((row) => filaAUsuario(row))
}

// Datos que pertenecen a cada cliente (el resto es del dispositivo).
// Por ahora siguen siendo 100% locales aunque uses Supabase para las
// cuentas — moverlos también a la nube es un siguiente paso aparte.
export const USER_SCOPED_KEYS = [
  'ds_vehiculos', 'ds_agenda', 'ds_docs', 'ds_garantias',
  'ds_checklist_history', 'ds_sos_contact_name', 'ds_sos_contact_phone',
]

export function readUserData(uid, key, fallback = []) {
  return read(`${key}:${uid}`, fallback)
}
