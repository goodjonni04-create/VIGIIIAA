import { useEffect, useRef } from 'react'

// Animación de transición al iniciar sesión: una "gota" roja que crece
// desde abajo y se derrama cubriendo toda la pantalla (con gotas más
// chicas salpicando alrededor), y luego se desvanece revelando el panel.
// Todo con CSS (transform/opacity), nada de librerías nuevas.
//
// Orden correcto: primero se ve SOLO la animación. Cuando la gota ya cubrió
// toda la pantalla (COBERTURA_MS) se avisa con `onCover` para que recién ahí
// se monte el panel por debajo, y al terminar el desvanecido (`onDone`) se
// retira la animación.
const COBERTURA_MS = 650 // la gota termina de crecer en .62s (ver blobRise)
const DURACION_MS = 1100

export default function LoginSplash({ onCover, onDone }) {
  const dropsRef = useRef(null)
  // Guardamos los callbacks en refs: si el padre se vuelve a renderizar (p. ej.
  // al montar el panel) los temporizadores NO se reinician.
  const coverRef = useRef(onCover)
  const doneRef = useRef(onDone)
  coverRef.current = onCover
  doneRef.current = onDone

  useEffect(() => {
    const field = dropsRef.current
    if (field && field.childElementCount === 0) {
      const total = 7
      for (let i = 0; i < total; i++) {
        const d = document.createElement('span')
        d.className = 'splash-drop'
        // Ángulo hacia "arriba y a los costados", como una salpicadura real
        const angle = -90 + (Math.random() * 150 - 75)
        const dist = 70 + Math.random() * 170
        const rad = (angle * Math.PI) / 180
        d.style.setProperty('--dx', Math.cos(rad) * dist + 'px')
        d.style.setProperty('--dy', Math.sin(rad) * dist + 'px')
        d.style.setProperty('--sz', 8 + Math.random() * 20 + 'px')
        d.style.animationDelay = Math.random() * 120 + 'ms'
        field.appendChild(d)
      }
    }
    const t1 = setTimeout(() => coverRef.current?.(), COBERTURA_MS)
    const t2 = setTimeout(() => doneRef.current?.(), DURACION_MS)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [])

  return (
    <div className="login-splash" aria-hidden="true">
      <div className="splash-blob" />
      <div className="splash-drops" ref={dropsRef} />
    </div>
  )
}
