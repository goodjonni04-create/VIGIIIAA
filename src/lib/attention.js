// Monitor de atención del conductor a partir de los 68 puntos faciales de
// face-api.js. No usa modelos extra: solo geometría.
//  - Ojos cerrados: EAR (Eye Aspect Ratio) frente a la apertura habitual de
//    la persona (línea base adaptativa, así funciona con lentes u ojos rasgados).
//  - Cabeza girada: posición de la nariz entre los extremos de la mandíbula.
//  - Sin rostro: el conductor dejó de mirar a la cámara.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const eyeEar = (p, i) => (dist(p[i + 1], p[i + 5]) + dist(p[i + 2], p[i + 4])) / (2 * dist(p[i], p[i + 3]))

export function createAttentionMonitor() {
  let baseline = 0.28
  let closedSince = null
  let awaySince = null
  let lostSince = null
  const window5s = [] // { t, closed }

  return {
    update(face, now) {
      if (!face || !face.landmarks || face.landmarks.length < 68) {
        if (lostSince == null) lostSince = now
        closedSince = null
        awaySince = null
        window5s.length = 0
        const lost = now - lostSince
        return {
          state: lost > 3000 ? 'away' : 'ok', ear: null, yaw: null,
          alert: lost > 3000 ? { key: 'noface', level: 'warn', text: 'No te veo. Mantén la vista al frente.' } : null,
        }
      }
      lostSince = null
      const p = face.landmarks
      const ear = (eyeEar(p, 36) + eyeEar(p, 42)) / 2
      if (ear > baseline * 0.85) baseline = Math.min(0.4, Math.max(0.2, baseline * 0.98 + ear * 0.02))
      const closed = ear < baseline * 0.7

      const yaw = (p[30].x - p[0].x) / Math.max(1, p[16].x - p[0].x) // ~0.5 = de frente
      const away = yaw < 0.3 || yaw > 0.7

      closedSince = closed ? closedSince ?? now : null
      awaySince = away ? awaySince ?? now : null
      window5s.push({ t: now, closed })
      while (window5s.length && now - window5s[0].t > 5000) window5s.shift()
      const perclos = window5s.filter((w) => w.closed).length / Math.max(1, window5s.length)

      let alert = null
      if (closedSince != null && now - closedSince > 1200) {
        alert = { key: 'sleep', level: 'bad', text: '¡Somnolencia! Detente a descansar.' }
      } else if (awaySince != null && now - awaySince > 1800) {
        alert = { key: 'away', level: 'bad', text: 'Mira al frente, atención a la vía.' }
      } else if (window5s.length > 12 && perclos > 0.4) {
        alert = { key: 'tired', level: 'warn', text: 'Se nota cansancio. Considera una pausa.' }
      }
      return { state: alert ? alert.key : 'ok', ear, yaw, alert }
    },
  }
}
