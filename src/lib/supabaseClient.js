import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'

// true solo si el usuario ya pegó sus datos reales en config.js.
// Mientras no lo haga, toda la app sigue funcionando 100% local, igual que
// hasta ahora (ver auth.js: cada función revisa esto antes de usar la nube).
export function supabaseConfigurado() {
  return (
    SUPABASE_URL && SUPABASE_URL !== 'TU_SUPABASE_URL' &&
    SUPABASE_ANON_KEY && SUPABASE_ANON_KEY !== 'TU_SUPABASE_ANON_KEY'
  )
}

export const supabase = supabaseConfigurado()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null
