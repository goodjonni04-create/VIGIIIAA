// Fondo del panel (todo lo de después de iniciar sesión): olas animadas
// en tonos rojo/salmón, en vez de los círculos del login. 3 capas de SVG
// que se desplazan a distinta velocidad (efecto de profundidad), cada
// una es un patrón que se repite exacto para que el loop no se note.
export default function WaveBackground() {
  const WAVE_PATH =
    'M0,150 Q150,90 300,150 T600,150 T900,150 T1200,150 T1500,150 T1800,150 T2100,150 T2400,150 L2400,300 L0,300 Z'
  const CAPAS = ['wave-1', 'wave-2', 'wave-3', 'wave-4', 'wave-5']
  return (
    <div id="wavebg" aria-hidden="true">
      {CAPAS.map((c) => (
        <svg key={c} className={'wave-layer ' + c} viewBox="0 0 2400 300" preserveAspectRatio="none">
          <path d={WAVE_PATH} />
        </svg>
      ))}
    </div>
  )
}
