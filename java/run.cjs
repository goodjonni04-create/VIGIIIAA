// Compila y ejecuta el motor Java de VIGIA (JDK 17+ en el PATH). Se lanza con: npm run java
const { execFileSync, spawn } = require('child_process')
const fs = require('fs'), path = require('path')
const listar = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? listar(path.join(d, e.name)) : e.name.endsWith('.java') ? [path.join(d, e.name)] : [])
const bin = path.join(__dirname, 'bin')
fs.mkdirSync(bin, { recursive: true })
try { execFileSync('javac', ['-encoding', 'UTF-8', '-d', bin, ...listar(path.join(__dirname, 'src'))], { stdio: 'inherit' }) }
catch { console.error('\n[VIGIA] No se pudo compilar. Instala un JDK 17+ y verifica que "javac -version" funcione.'); process.exit(1) }
const env = { ...process.env }
// URL de Oracle (ORDS): variable ORDS_URL o archivo java/ords_url.txt (una sola linea)
const urlFile = path.join(__dirname, 'ords_url.txt')
if (!env.ORDS_URL && fs.existsSync(urlFile)) {
  const l = fs.readFileSync(urlFile, 'utf8').split(/\r?\n/).map((x) => x.trim()).find((x) => x && !x.startsWith('#'))
  if (l) env.ORDS_URL = l
}
if (!env.EMPLEADO_PASS && !env.SIN_LOGIN) env.SIN_LOGIN = '1' // local: el login real es el de la app React
env.WEB_DIR = env.WEB_DIR || path.join(__dirname, '..', 'dist')
const p = spawn('java', ['-Dfile.encoding=UTF-8', '-cp', bin, 'vigia.reco.Servidor'], { stdio: 'inherit', env })
p.on('exit', (c) => process.exit(c ?? 0))
process.on('SIGINT', () => p.kill())
