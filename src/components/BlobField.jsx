import { useEffect, useRef } from 'react'

// Círculos difusos que "respiran" (crecen y se encogen), cada uno con su
// propia duración y retraso. Solo se anima transform → barato para la GPU.
// El color sale de variables CSS, por eso cambia bien con el tema claro/oscuro.
const TONES = ['b-red', 'b-mid', 'b-dark', 'b-mid', 'b-red', 'b-dark']

export default function BlobField() {
  const fieldRef = useRef(null)

  useEffect(() => {
    const field = fieldRef.current
    if (!field || field.childElementCount > 0) return
    const count = window.innerWidth < 700 ? 6 : 10
    for (let i = 0; i < count; i++) {
      const b = document.createElement('div')
      b.className = 'blob ' + TONES[i % TONES.length]
      const size = 240 + Math.random() * 300
      b.style.width = size + 'px'
      b.style.height = size + 'px'
      b.style.left = Math.random() * 100 - 10 + '%'
      b.style.top = Math.random() * 100 - 10 + '%'
      b.style.setProperty('--s1', (0.75 + Math.random() * 0.25).toFixed(2))
      b.style.setProperty('--s2', (1.15 + Math.random() * 0.45).toFixed(2))
      b.style.setProperty('--dx', Math.random() * 80 - 40 + 'px')
      b.style.setProperty('--dy', Math.random() * 80 - 40 + 'px')
      b.style.animationDuration = 9 + Math.random() * 11 + 's'
      b.style.animationDelay = -Math.random() * 14 + 's'
      field.appendChild(b)
    }
  }, [])

  return <div id="blobfield" ref={fieldRef} aria-hidden="true"></div>
}
