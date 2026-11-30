// Escena animada de la portada (v2). Ciclo de 10 s, contado con una sola línea de tiempo:
//   0–55 %  el auto avanza de noche/atardecer (paisaje en paralaje, ruedas girando, faros),
//           la IA detecta el semáforo y el rostro del conductor;
//   55–64 % el semáforo pasa a rojo: el auto frena (el paisaje y las ruedas se detienen
//           de verdad, la carrocería cabecea, luces de freno);
//   64–88 % detenido: el conductor gira a mirar la cámara y saluda con un "like";
//   88–100% semáforo en verde y arranca otra vez.
// Todo es SVG + CSS (sin video ni imágenes). Los estilos están en landing.css (.da-*).
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i))

// Rascacielos de la silueta de fondo: [x, ancho, alto] dentro de un periodo de 240
const EDIF = [[6, 28, 34], [38, 22, 52], [64, 30, 26], [98, 24, 44], [126, 34, 30], [164, 20, 58], [188, 28, 36], [220, 16, 22]]

function Rueda({ cx, cy }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <g className="da-wheel">
        <circle r="16" fill="#100c0c" />
        <circle r="13.2" fill="none" stroke="#231c1c" strokeWidth="1.2" />
        <circle r="10.6" fill="url(#daRim)" />
        {rep(5, (i) => <rect key={i} x="-1.4" y="-9.6" width="2.8" height="8.2" rx="1.3" fill="#4a4242" transform={`rotate(${i * 72})`} />)}
        <circle r="3.2" fill="#2a2222" />
        <circle r="1.3" fill="#ef3b3b" />
      </g>
    </g>
  )
}

export default function DriverAnimation() {
  return (
    <div className="driver-scene">
      <div className="rec-badge"><span className="rec-dot" /> REC</div>
      <div className="rec-time">00:12</div>
      <span className="rec-corner tl" /><span className="rec-corner tr" />
      <span className="rec-corner bl" /><span className="rec-corner br" />

      <svg viewBox="0 0 400 240" className="driver-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Un auto se detiene en un semáforo y el conductor saluda a la cámara">
        <defs>
          <linearGradient id="daSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#12070d" /><stop offset=".55" stopColor="#4a1222" /><stop offset="1" stopColor="#f2603c" />
          </linearGradient>
          <radialGradient id="daSun"><stop offset="0" stopColor="#ffd08a" /><stop offset=".45" stopColor="#ff8a4d" stopOpacity=".9" /><stop offset="1" stopColor="#ef3b3b" stopOpacity="0" /></radialGradient>
          <linearGradient id="daRoad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2324" /><stop offset="1" stopColor="#120d0e" /></linearGradient>
          <linearGradient id="daBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff6b5c" /><stop offset=".5" stopColor="#ef3b3b" /><stop offset="1" stopColor="#9d1527" /></linearGradient>
          <linearGradient id="daGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3b3036" /><stop offset="1" stopColor="#100b0e" /></linearGradient>
          <linearGradient id="daRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d6cfcc" /><stop offset="1" stopColor="#6b6462" /></linearGradient>
          <linearGradient id="daBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffe9b0" stopOpacity=".55" /><stop offset="1" stopColor="#ffe9b0" stopOpacity="0" /></linearGradient>
          <linearGradient id="daLamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd9a0" stopOpacity=".28" /><stop offset="1" stopColor="#ffd9a0" stopOpacity="0" /></linearGradient>
          <radialGradient id="daGlowR"><stop offset="0" stopColor="#ff3b3b" stopOpacity=".9" /><stop offset="1" stopColor="#ff3b3b" stopOpacity="0" /></radialGradient>
          <radialGradient id="daGlowA"><stop offset="0" stopColor="#ffb02e" stopOpacity=".9" /><stop offset="1" stopColor="#ffb02e" stopOpacity="0" /></radialGradient>
          <radialGradient id="daGlowG"><stop offset="0" stopColor="#2fd27a" stopOpacity=".9" /><stop offset="1" stopColor="#2fd27a" stopOpacity="0" /></radialGradient>
          <clipPath id="daBodyClip"><path d="M4,48 L3,34 Q4,27 12,25 L36,22 Q46,4 70,2 L108,2 Q130,4 146,23 L168,27 Q180,30 181,40 L181,48 Q181,51 177,51 L8,51 Q4,51 4,48 Z" /></clipPath>
          <clipPath id="daGlassClip"><path d="M41,23 Q49,8 70,5.5 L106,5.5 Q126,7 142,23 Z" /></clipPath>
        </defs>

        {/* cielo, sol y estrellas */}
        <rect width="400" height="160" fill="url(#daSky)" />
        <circle cx="300" cy="138" r="44" fill="url(#daSun)" />
        <circle cx="300" cy="142" r="17" fill="#ffc77a" opacity=".95" />
        <g fill="#fff" className="da-stars">
          <circle cx="40" cy="22" r="1" /><circle cx="110" cy="44" r=".8" /><circle cx="176" cy="16" r="1" /><circle cx="236" cy="38" r=".8" /><circle cx="360" cy="24" r="1" /><circle cx="70" cy="70" r=".7" />
        </g>

        {/* montañas lejanas (periodo 200, avanzan muy despacio) */}
        <g className="da-layer" style={{ '--t': 200 }}>
          {rep(3, (k) => <path key={k} transform={`translate(${k * 200} 0)`} d="M0,152 L0,122 L30,98 L52,114 L86,80 L120,112 L150,94 L200,122 L200,152 Z" fill="#2a0f1c" />)}
        </g>
        {/* ciudad (periodo 240) con ventanas encendidas */}
        <g className="da-layer" style={{ '--t': 480 }}>
          {rep(4, (k) => (
            <g key={k} transform={`translate(${k * 240} 0)`}>
              {EDIF.map(([x, w, h], i) => (
                <g key={i}>
                  <rect x={x} y={158 - h} width={w} height={h} fill="#160a10" />
                  {rep(Math.floor(h / 10), (r) => <rect key={r} x={x + 4 + ((r * 7 + i * 3) % Math.max(4, w - 10))} y={158 - h + 5 + r * 9} width="3" height="2.4" fill="#ffb56b" opacity={(r + i) % 3 === 0 ? 0 : 0.75} />)}
                </g>
              ))}
            </g>
          ))}
        </g>

        {/* acera y calzada */}
        <rect y="152" width="400" height="18" fill="#191214" />
        <rect y="168" width="400" height="2.4" fill="#4a3c3e" />
        <rect y="170" width="400" height="70" fill="url(#daRoad)" />
        <rect y="172" width="400" height="1.2" fill="#ef3b3b" opacity=".35" />

        {/* postes de alumbrado (periodo 140) */}
        <g className="da-layer" style={{ '--t': 420 }}>
          {rep(6, (k) => (
            <g key={k} transform={`translate(${k * 140 + 20} 0)`}>
              <path d="M8,106 L30,168 L-14,168 Z" fill="url(#daLamp)" />
              <rect x="0" y="106" width="2.2" height="62" fill="#3a2e30" />
              <path d="M1,106 Q1,100 10,100" fill="none" stroke="#3a2e30" strokeWidth="2" />
              <rect x="7" y="99" width="11" height="3" rx="1.5" fill="#ffd9a0" />
            </g>
          ))}
        </g>

        {/* rayas de la calzada (periodo 120) */}
        <g className="da-layer" style={{ '--t': 600 }}>
          {rep(9, (k) => <rect key={k} x={k * 120} y="224" width="60" height="4.5" rx="2" fill="#7c7270" />)}
        </g>

        {/* semáforo al fondo + caja de detección de la IA */}
        <g>
          <rect x="329" y="116" width="2.4" height="52" fill="#3a2e30" />
          <rect x="322" y="82" width="16" height="36" rx="3.5" fill="#120e0e" stroke="#3d3233" strokeWidth="1" />
          <circle cx="330" cy="91" r="9" fill="url(#daGlowR)" className="da-lamp-r" />
          <circle cx="330" cy="100" r="9" fill="url(#daGlowA)" className="da-lamp-a" />
          <circle cx="330" cy="109" r="9" fill="url(#daGlowG)" className="da-lamp-g" />
          <circle cx="330" cy="91" r="3.4" fill="#ff3b3b" className="da-lamp-r" />
          <circle cx="330" cy="100" r="3.4" fill="#ffb02e" className="da-lamp-a" />
          <circle cx="330" cy="109" r="3.4" fill="#2fd27a" className="da-lamp-g" />
          <g className="da-hud" fill="none" stroke="#ff6a55" strokeWidth="1.3" strokeLinecap="round">
            <path d="M317,88 V79 H326 M343,88 V79 H334 M317,112 V121 H326 M343,112 V121 H334" />
            <rect x="301" y="66" width="60" height="10" rx="5" fill="rgba(10,7,7,.85)" stroke="rgba(255,255,255,.2)" strokeWidth=".6" />
            <text x="331" y="73.4" textAnchor="middle" fontSize="6.3" fontWeight="700" fill="#fff" stroke="none" fontFamily="Poppins, Inter, sans-serif">SEMÁFORO · 91%</text>
          </g>
        </g>

        {/* sombra bajo el auto */}
        <ellipse cx="196" cy="202" rx="98" ry="5.5" fill="#000" opacity=".55" />

        {/* polvo y líneas de velocidad (solo mientras avanza) */}
        <g className="da-drive">
          {rep(3, (i) => <circle key={i} className="da-dust" style={{ animationDelay: `${i * 0.3}s` }} cx="104" cy="196" r="3.4" fill="#b3a39f" />)}
          {[150, 164, 178, 190].map((y, i) => <line key={y} className="da-speed" style={{ animationDelay: `${i * 0.12}s` }} x1="6" y1={y} x2={56 - i * 6} y2={y} stroke="#fff" strokeOpacity=".32" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="22 40" />)}
        </g>

        {/* AUTO */}
        <g transform="translate(105 134)">
          <g className="da-car">
            <g className="da-pitch">
              {/* haz de los faros */}
              <polygon points="181,35 292,16 292,60 181,42" fill="url(#daBeam)" className="da-beam" />
              {/* carrocería */}
              <path d="M4,48 L3,34 Q4,27 12,25 L36,22 Q46,4 70,2 L108,2 Q130,4 146,23 L168,27 Q180,30 181,40 L181,48 Q181,51 177,51 L8,51 Q4,51 4,48 Z" fill="url(#daBody)" />
              <g clipPath="url(#daBodyClip)">
                <circle cx="42" cy="50" r="19.5" fill="#0a0606" /><circle cx="142" cy="50" r="19.5" fill="#0a0606" />
                <rect x="0" y="44" width="190" height="9" fill="#000" opacity=".28" />
                <path d="M6,30.5 Q90,26 178,31.5" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.1" />
                <path d="M8,21 Q70,-2 150,18 L150,0 L0,0 Z" fill="#fff" opacity=".1" />
              </g>
              <path d="M88,25 L88,46 M41,25 L39,46" stroke="#000" strokeOpacity=".3" strokeWidth=".9" fill="none" />
              <rect x="93" y="30.5" width="11" height="2.4" rx="1.2" fill="#fff" opacity=".6" />
              {/* vidrios + conductor */}
              <path d="M41,23 Q49,8 70,5.5 L106,5.5 Q126,7 142,23 Z" fill="url(#daGlass)" />
              <g clipPath="url(#daGlassClip)">
                <rect x="92" y="9" width="8" height="16" rx="3" fill="#2a2224" />
                <g className="da-face-drive">
                  <circle cx="108" cy="16" r="7.4" fill="#e8b48f" />
                  <path d="M100.6,15.5 Q100.6,7.6 108,7.6 Q115.4,7.6 115.4,14 Q112,10.6 108,10.8 Q103.4,10.8 100.6,15.5 Z" fill="#2a1a16" />
                  <circle cx="112.4" cy="16" r="1.05" fill="#2a1a16" />
                  <path d="M115,17 l1.8,1.6 l-1.8,.6" fill="#d89c78" />
                </g>
                <g className="da-face-cam">
                  <circle cx="108" cy="16" r="7.4" fill="#e8b48f" />
                  <path d="M100.6,15 Q100.6,7.6 108,7.6 Q115.4,7.6 115.4,15 Q112,10.4 108,10.6 Q104,10.4 100.6,15 Z" fill="#2a1a16" />
                  <circle cx="105" cy="15.6" r="1" fill="#2a1a16" /><circle cx="111" cy="15.6" r="1" fill="#2a1a16" />
                  <path d="M104.6,19 Q108,22.4 111.4,19" fill="none" stroke="#9a3a3a" strokeWidth="1.1" strokeLinecap="round" />
                </g>
                <path d="M48,21 Q60,9 78,8 L70,22 Z" fill="#fff" opacity=".1" />
              </g>
              {/* caja de detección del rostro */}
              <path d="M98,7 h-3 v3 M118,7 h3 v3 M98,25 h-3 v-3 M118,25 h3 v-3" fill="none" stroke="#2fd27a" strokeWidth="1.1" strokeLinecap="round" className="da-facebox" />
              {/* retrovisor, faros y luces de freno */}
              <path d="M141,24 l8,-1 l1.4,4 l-8.6,1 z" fill="#2a1c20" />
              <ellipse cx="178" cy="37" rx="3.4" ry="2.4" fill="#fff6d6" />
              <circle cx="178" cy="37" r="9" fill="#ffe9b0" opacity=".25" className="da-beam" />
              <rect x="2" y="31" width="5.4" height="9" rx="2" fill="#ff2d2d" />
              <circle cx="3" cy="36" r="13" fill="url(#daGlowR)" className="da-brake" />
            </g>
          </g>
        </g>

        {/* ruedas (el giro se detiene cuando el auto frena) */}
        <Rueda cx={147} cy={184} />
        <Rueda cx={247} cy={184} />

        {/* "like" del conductor al detenerse */}
        <g className="da-like">
          <circle cx="252" cy="118" r="15" fill="#fff" />
          <path d="M246,124 L246,113 L249,113 L251,108 Q252,106 254,107 Q256,108 255,111 L253,113 L257,113 Q259,113 259,116 L257,123 Q256,124 255,124 Z" fill="#ef3b3b" />
        </g>
      </svg>
    </div>
  )
}
