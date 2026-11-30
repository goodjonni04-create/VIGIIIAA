// Color aproximado del vehículo: muestrea la zona central de la carrocería,
// clasifica cada píxel (negro / blanco / gris / tono) y devuelve el dominante.
// Los píxeles muy oscuros pesan menos porque llantas y vidrios siempre lo son.

function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
    else if (max === g) h = ((b - r) / d + 2) * 60
    else h = ((r - g) / d + 4) * 60
  }
  return { h, s: max === 0 ? 0 : d / max, v: max * 255 }
}

function nameFor({ h, s, v }) {
  if (v < 55) return 'Negro'
  if (s < 0.16) return v > 200 ? 'Blanco' : v > 120 ? 'Gris plata' : 'Gris oscuro'
  if (h < 14 || h >= 345) return 'Rojo'
  if (h < 42) return 'Naranja'
  if (h < 68) return 'Amarillo'
  if (h < 165) return 'Verde'
  if (h < 255) return 'Azul'
  if (h < 320) return 'Morado'
  return 'Rojo'
}

// canvas: recorte del vehículo. Devuelve el nombre del color o ''.
export function estimateVehicleColor(canvas) {
  const w = canvas.width
  const h = canvas.height
  if (!w || !h) return ''
  const x0 = Math.floor(w * 0.2)
  const y0 = Math.floor(h * 0.3)
  const rw = Math.max(1, Math.floor(w * 0.6))
  const rh = Math.max(1, Math.floor(h * 0.5))
  const data = canvas.getContext('2d').getImageData(x0, y0, rw, rh).data
  const counts = {}
  for (let i = 0; i < data.length; i += 16) { // 1 de cada 4 píxeles
    const c = nameFor(rgbToHsv(data[i], data[i + 1], data[i + 2]))
    counts[c] = (counts[c] || 0) + (c === 'Negro' || c === 'Gris oscuro' ? 0.6 : 1)
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  return best ? best[0] : ''
}
