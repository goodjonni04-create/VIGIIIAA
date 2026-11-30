import * as faceapi from 'face-api.js'
import { loadFaceModels } from './faceapi.js'

// ============================================================
// RECONOCIMIENTO DEL DNI (100 % en el navegador, gratis)
//
// 1) ¿Es un DNI?  OCR (tesseract.js) busca el texto típico del documento
//    peruano ("REPÚBLICA DEL PERÚ", "DNI", "RENIEC", "APELLIDOS"…) y un
//    número de 8 dígitos, y se combina con la geometría de la imagen
//    (proporción de tarjeta y tamaño del rostro respecto al documento).
// 2) ¿De quién es?  Se localiza el rostro más grande del documento (probando
//    la imagen girada por si la foto está de costado), se recorta y se amplía
//    para obtener un descriptor facial de 128 valores fiable.
// ============================================================

const KEYWORDS = [
  /REPUBLICA|REPÚBLICA/, /PERU|PERÚ/, /\bDNI\b|D\.N\.I/, /DOCUMENTO\s+NACIONAL/, /IDENTIDAD/,
  /RENIEC|REGISTRO\s+NACIONAL/, /APELLIDO/, /NOMBRES?/, /NACIMIENTO/, /ESTADO\s+CIVIL|SEXO|UBIGEO/,
]

const MAX_W = 1400

function toCanvas(img, rotation = 0) {
  const sw = img.naturalWidth || img.width
  const sh = img.naturalHeight || img.height
  const scale = Math.min(1, MAX_W / Math.max(sw, sh))
  const w = Math.round(sw * scale)
  const h = Math.round(sh * scale)
  const c = document.createElement('canvas')
  const swap = rotation === 90 || rotation === 270
  c.width = swap ? h : w
  c.height = swap ? w : h
  const ctx = c.getContext('2d')
  ctx.translate(c.width / 2, c.height / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  return c
}

const opts = (score, size = 608) => new faceapi.TinyFaceDetectorOptions({ inputSize: size, scoreThreshold: score })
const areaOf = (b) => b.width * b.height
const mejor = (boxes) => boxes.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a))

// Mosaicos solapados y ampliados: en una foto de todo el DNI la foto del
// titular es pequeña, y el detector rápido la pierde si no se la acerca.
async function detectarEnMosaicos(canvas, score) {
  const tw = Math.round(canvas.width * 0.6)
  const th = Math.round(canvas.height * 0.6)
  const out = []
  for (const oy of [0, canvas.height - th]) {
    for (const ox of [0, canvas.width - tw]) {
      const t = document.createElement('canvas')
      const k = Math.max(1, 800 / Math.max(tw, th))
      t.width = Math.round(tw * k)
      t.height = Math.round(th * k)
      t.getContext('2d').drawImage(canvas, ox, oy, tw, th, 0, 0, t.width, t.height)
      const faces = await faceapi.detectAllFaces(t, opts(score, 608))
      faces.forEach((f) => out.push({ x: ox + f.box.x / k, y: oy + f.box.y / k, width: f.box.width / k, height: f.box.height / k }))
    }
  }
  return out
}

// Busca el rostro más grande probando 0°, 90°, 270° y 180°, cada vez más permisivo.
async function findDniFace(img) {
  const pasadas = [
    { tipo: 'completa', score: 0.3, size: 608, giros: [0, 90, 270, 180] },
    { tipo: 'completa', score: 0.12, size: 416, giros: [0, 90, 270] },
    { tipo: 'mosaicos', score: 0.25, size: 608, giros: [0, 90, 270] },
  ]
  for (const p of pasadas) {
    for (const rotation of p.giros) {
      const canvas = toCanvas(img, rotation)
      let boxes = []
      if (p.tipo === 'completa') boxes = (await faceapi.detectAllFaces(canvas, opts(p.score, p.size))).map((f) => f.box)
      else boxes = await detectarEnMosaicos(canvas, p.score)
      if (boxes.length) return { canvas, box: mejor(boxes), rotation }
    }
  }
  return null
}

// Recorta el rostro con margen, lo amplía y saca el descriptor de 128 valores.
// Si no sale a la primera, reintenta con más margen y otros tamaños de detección.
async function descriptorFromCrop(canvas, box) {
  for (const [padK, inputSize, score] of [[0.45, 416, 0.2], [0.8, 416, 0.1], [0.45, 608, 0.1], [1.2, 320, 0.1]]) {
    const pad = Math.max(box.width, box.height) * padK
    const x = Math.max(0, box.x - pad)
    const y = Math.max(0, box.y - pad)
    const w = Math.min(canvas.width - x, box.width + pad * 2)
    const h = Math.min(canvas.height - y, box.height + pad * 2)
    const size = 420
    const crop = document.createElement('canvas')
    crop.width = size
    crop.height = Math.round((size * h) / w)
    crop.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, crop.width, crop.height)
    const r = await faceapi
      .detectSingleFace(crop, new faceapi.TinyFaceDetectorOptions({ inputSize, scoreThreshold: score }))
      .withFaceLandmarks()
      .withFaceDescriptor()
    if (r) return r.descriptor
  }
  return null
}

// OCR con contraste mejorado. Devuelve '' si no se puede ejecutar (sin red, etc.).
let workerPromise = null
async function runOcr(canvas, reforzado = false) {
  try {
    if (!workerPromise) {
      workerPromise = import('tesseract.js').then(({ createWorker }) => createWorker('spa'))
    }
    const worker = await workerPromise
    const c = document.createElement('canvas')
    const k = reforzado ? Math.max(1, 2000 / canvas.width) : 1
    c.width = Math.round(canvas.width * k)
    c.height = Math.round(canvas.height * k)
    const ctx = c.getContext('2d')
    ctx.filter = reforzado ? 'grayscale(1) contrast(2.3) brightness(1.08)' : 'grayscale(1) contrast(1.6)'
    ctx.drawImage(canvas, 0, 0, c.width, c.height)
    const { data } = await Promise.race([
      worker.recognize(c),
      new Promise((_, rej) => setTimeout(() => rej(new Error('OCR tardó demasiado')), 60000)),
    ])
    return { ok: true, text: (data.text || '').toUpperCase() }
  } catch (e) {
    console.warn('[VIGÍA] OCR no disponible:', e)
    workerPromise = null
    return { ok: false, text: '' }
  }
}

// Extrae el número de documento evitando confundirlo con fechas.
// Prioridades:
//  1) El formato "CUI" del DNI peruano: 8 dígitos + dígito verificador
//     separado por guion o espacio (ej. "70527258-7").
//  2) Un grupo de 8 dígitos que aparezca justo después de una palabra
//     típica del número de documento ("DNI", "N°", "IDENTIDAD", "CUI"...).
//  3) Cualquier grupo de 8 dígitos que NO esté pegado a una palabra de
//     fecha ("NACIMIENTO", "EMISIÓN", "CADUCIDAD", "VALIDEZ"...), para no
//     confundirlo con una fecha sin separadores.
//  4) Si no queda ninguna opción mejor, el primer grupo de 8 dígitos que
//     haya (como antes), pero marcado como poco confiable.
const PALABRAS_FECHA = /(NACIMIENTO|EMISI[OÓ]N|CADUCIDAD|VALIDEZ|VIGENCIA)/
const PALABRAS_NUMERO = /(DNI|CUI|N[°ºÚU]?\s*DE?\s*DOC|IDENTIDAD|N[°º])[^\d]{0,12}(\d{8})/

function extraerNumeroDni(texto) {
  const conGuion = texto.match(/\b(\d{8})[-\s](\d)\b/)
  if (conGuion) return { numero: conGuion[1], confiable: true }

  const conEtiqueta = texto.match(PALABRAS_NUMERO)
  if (conEtiqueta) return { numero: conEtiqueta[2], confiable: true }

  const todos = [...texto.matchAll(/\b(\d{8})\b/g)]
  for (const m of todos) {
    const antes = texto.slice(Math.max(0, m.index - 18), m.index)
    const despues = texto.slice(m.index + 8, m.index + 26)
    if (!PALABRAS_FECHA.test(antes) && !PALABRAS_FECHA.test(despues)) {
      return { numero: m[1], confiable: true }
    }
  }
  if (todos.length) return { numero: todos[0][1], confiable: false }
  return { numero: '', confiable: false }
}

// Corrige confusiones típicas del OCR SOLO dentro de grupos que parecen un número
// (O→0, I/L/|→1, S→5, B→8, Z→2) para no perder el DNI por una letra mal leída.
function limpiarDigitos(texto) {
  return texto.replace(/[0-9OQDILSBZ|]{8,10}/g, (m) => {
    const dig = (m.match(/\d/g) || []).length
    if (dig < 5) return m
    return m.replace(/[OQD]/g, '0').replace(/[IL|]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2')
  })
}

// Todos los grupos de 8 dígitos posibles: sueltos, pegados al dígito verificador
// (9 dígitos), en la franja MRZ del reverso (PER########) o con espacios internos.
function candidatosNumero(texto) {
  const t = limpiarDigitos(texto)
  const set = new Set()
  for (const m of t.matchAll(/\d{8,10}/g)) {
    for (let i = 0; i + 8 <= m[0].length; i++) set.add(m[0].slice(i, i + 8))
  }
  for (const m of t.matchAll(/\b(\d{2})[\s.-]?(\d{3})[\s.-]?(\d{3})\b/g)) set.add(m[1] + m[2] + m[3])
  return [...set]
}

function distanciaEdicion(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  }
  return dp[a.length][b.length]
}

// Compara contra el DNI que el usuario registró: 'exacto' si aparece tal cual entre
// los números leídos, 'parecido' si difiere en 1 dígito (error típico de OCR), 'no' si no.
export function compararConDni(candidatos, esperado) {
  if (!esperado) return 'sin-dato'
  if (candidatos.includes(esperado)) return 'exacto'
  if (candidatos.some((c) => distanciaEdicion(c, esperado) <= 1)) return 'parecido'
  return 'no'
}

// Resultado: { verdict: 'dni'|'probable'|'no', hits, number, descriptor, faceFound, ocrOk, reasons[] }
export async function analyzeDni(img, { dniEsperado = '' } = {}) {
  await loadFaceModels()
  const found = await findDniFace(img)
  const reasons = []

  const iw = found ? found.canvas.width : img.naturalWidth
  const ih = found ? found.canvas.height : img.naturalHeight
  const aspect = Math.max(iw, ih) / Math.min(iw, ih)
  const faceRatio = found ? (found.box.width * found.box.height) / (iw * ih) : 0
  const geometryOk = !!found && aspect >= 1.1 && aspect <= 2.4 && faceRatio >= 0.004 && faceRatio <= 0.35

  let descriptor = null
  if (found) {
    reasons.push('Se encontró un rostro en el documento.')
    descriptor = await descriptorFromCrop(found.canvas, found.box)
    if (!descriptor) reasons.push('El rostro del documento es muy pequeño o borroso.')
  } else {
    reasons.push('No se encontró ningún rostro en la imagen.')
  }
  if (geometryOk) reasons.push('La proporción corresponde a una tarjeta de identidad.')

  const base = found ? found.canvas : toCanvas(img, 0)
  let ocr = await runOcr(base)
  let candidatos = candidatosNumero(ocr.text)
  // Segunda lectura reforzada (más grande y con más contraste) si el número
  // registrado no aparece todavía: ayuda con fotos oscuras o con poco detalle.
  if (ocr.ok && dniEsperado && !candidatos.includes(dniEsperado)) {
    const ocr2 = await runOcr(base, true)
    if (ocr2.ok) {
      ocr = { ok: true, text: ocr.text + '\n' + ocr2.text }
      candidatos = candidatosNumero(ocr.text)
    }
  }
  const hits = KEYWORDS.filter((k) => k.test(limpiarDigitos(ocr.text))).length
  let { numero: number, confiable: numberConfiable } = extraerNumeroDni(limpiarDigitos(ocr.text))
  const comparacion = compararConDni(candidatos, dniEsperado)
  if (comparacion === 'exacto') { number = dniEsperado; numberConfiable = true }
  if (ocr.ok) {
    reasons.push(hits ? `Texto de DNI reconocido (${hits} coincidencias).` : 'No se reconoció texto propio de un DNI.')
    if (number) reasons.push(numberConfiable ? `Número detectado: ${number}.` : `Posible número detectado: ${number} (revisa que coincida).`)
  } else {
    reasons.push('Lectura de texto no disponible: se validó solo por forma y rostro.')
  }

  let verdict = 'no'
  if (found && descriptor) {
    if (ocr.ok) {
      if (hits >= 2) verdict = 'dni'
      else if (hits === 1 && geometryOk) verdict = 'probable'
    } else if (geometryOk) {
      verdict = 'probable'
    }
  }
  return { verdict, hits, number, candidatos, comparacion, descriptor, faceFound: !!found, ocrOk: ocr.ok, reasons }
}
