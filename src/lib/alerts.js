// Alertas sonoras y de voz 100 % locales (Web Audio + Web Speech), sin servicios externos.
let ctx = null

export function beep(level = 'warn') {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = level === 'bad' ? 880 : 620
    gain.gain.value = 0.08
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + (level === 'bad' ? 0.35 : 0.18))
  } catch { /* sin audio disponible */ }
}

export function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'es-ES'
    u.rate = 1.05
    window.speechSynthesis.speak(u)
  } catch { /* sin voz disponible */ }
}

// Devuelve notify(key, texto, nivel, activo): evita repetir la misma alerta
// antes de `cooldownMs`. Retorna true si realmente avisó.
export function createAlerter(cooldownMs = 7000) {
  const last = {}
  return (key, text, level, enabled = true) => {
    const now = Date.now()
    if (now - (last[key] || 0) < cooldownMs) return false
    last[key] = now
    if (enabled) {
      beep(level)
      speak(text)
    }
    return true
  }
}
