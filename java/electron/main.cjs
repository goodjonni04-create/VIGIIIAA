// Proceso principal de Electron: abre VIGÍA como app de escritorio.
// Nota: este archivo usa .cjs (CommonJS) a propósito, porque el resto del
// proyecto es "type": "module" (ESM) y el proceso principal de Electron
// funciona mejor en CommonJS clásico.
const { app, BrowserWindow, session } = require('electron')
const path = require('node:path')

// En desarrollo, apunta al servidor de Vite (`npm run electron:dev`).
// En producción, carga el build ya generado (`npm run electron:build`).
const isDev = !app.isPackaged
const DEV_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#0b0b0c', // evita el "flash" blanco al abrir (tema oscuro)
    autoHideMenuBar: true, // oculta la barra de menú clásica (Archivo/Editar…)
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (isDev) {
    win.loadURL(DEV_URL)
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

// VIGÍA necesita cámara (y, si se activa más adelante, micrófono) para el
// copiloto de vía y el monitor del conductor. Al ser una app de escritorio
// que el propio usuario instaló, se aprueban esos permisos automáticamente
// en vez de mostrar el diálogo típico del navegador (que aquí no aplica).
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(['media', 'camera', 'microphone'].includes(permission))
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
