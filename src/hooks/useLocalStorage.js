import { useState, useEffect } from 'react'
import { getSessionId, USER_SCOPED_KEYS } from '../lib/auth.js'

// Las claves que pertenecen a un cliente (vehículos, agenda, documentos…) se
// guardan con el id de su cuenta, así cada cliente ve solo lo suyo.
function resolveKey(key) {
  const uid = getSessionId()
  return uid && USER_SCOPED_KEYS.includes(key) ? `${key}:${uid}` : key
}

/** Persiste un array (o cualquier valor serializable) en localStorage. */
export default function useLocalStorage(key, initialValue = []) {
  const storageKey = resolveKey(key)
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      return raw ? JSON.parse(raw) : initialValue
    } catch {
      return initialValue
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
    } catch {
      /* ignora errores de cuota / modo privado */
    }
  }, [storageKey, value])

  return [value, setValue]
}
