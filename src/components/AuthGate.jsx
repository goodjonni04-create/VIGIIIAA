import { useEffect, useRef, useState } from 'react'
import Brand from './Brand.jsx'
import { login, register } from '../lib/auth.js'
import { enviarCodigo, verificarCodigo, cancelarVerificacion } from '../lib/twoFactor.js'
import { IcArrowRight, IcMail, IcShieldCheck } from './Icons.jsx'

const RESEND_SEGUNDOS = 30

export default function AuthGate({ onAuth, initialMode, onBackToLanding }) {
  // 'welcome' -> pantalla de bienvenida | 'auth' -> login/registro | 'verify' -> código de 2 pasos
  const [step, setStep] = useState(initialMode ? 'auth' : 'welcome')
  const [mode, setMode] = useState(initialMode === 'signup' ? 'signup' : 'login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [f, setF] = useState({
    nombre: '', email: '', telefono: '', dni: '', password: '',
    rol: 'cliente', staffCode: '', dosPasos: false,
  })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))

  // --- Verificación en dos pasos ---
  const [pendingUser, setPendingUser] = useState(null)
  const [verifyInfo, setVerifyInfo] = useState(null) // { demo, code, error }
  const [codigo, setCodigo] = useState('')
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const timerRef = useRef(null)

  useEffect(() => () => clearInterval(timerRef.current), [])

  function startCooldown() {
    setCooldown(RESEND_SEGUNDOS)
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) { clearInterval(timerRef.current); return 0 }
        return c - 1
      })
    }, 1000)
  }

  async function pedirCodigo(user) {
    setVerifyError('')
    setVerifyBusy(true)
    const info = await enviarCodigo(user.email, user.nombre)
    setVerifyInfo(info)
    setVerifyBusy(false)
    startCooldown()
  }

  async function submit() {
    setError('')
    setBusy(true)
    try {
      const user = mode === 'login' ? await login(f.email, f.password) : await register(f)
      if (user.dosPasos) {
        setPendingUser(user)
        setCodigo('')
        setStep('verify')
        await pedirCodigo(user)
      } else {
        onAuth(user)
      }
    } catch (e) {
      setError(e.message || 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmarCodigo() {
    setVerifyError('')
    const r = verificarCodigo(codigo)
    if (!r.ok) { setVerifyError(r.error); return }
    onAuth(pendingUser)
  }

  function cancelarVerify() {
    cancelarVerificacion()
    setPendingUser(null)
    setVerifyInfo(null)
    setStep('auth')
  }

  const onKey = (e) => { if (e.key === 'Enter') submit() }
  const onKeyVerify = (e) => { if (e.key === 'Enter') confirmarCodigo() }

  return (
    <div className="auth-wrap">
      <div className={'auth-card auth-step-' + step}>

        {step === 'welcome' && (
          <div className="auth-welcome">
            <div className="auth-hero">
              <div className="auth-hero-glow" />
              <Brand size={52} />
            </div>
            <div className="auth-welcome-body">
              <h1 className="auth-welcome-title">Bienvenido a VIGÍA</h1>
              <p className="auth-tagline">
                Tu copiloto atento: vigila la vía, cuida al conductor y guarda
                cada viaje con inteligencia artificial.
              </p>
              <button className="btn-continue" onClick={() => setStep('auth')}>
                <span>Continuar</span>
                <span className="btn-continue-arrow"><IcArrowRight /></span>
              </button>
            </div>
          </div>
        )}

        {step === 'auth' && (
          <div className="auth-form-step">
            <div className="d-flex justify-content-center mb-1">
              <Brand size={40} />
            </div>
            <div className="auth-tagline mb-3">Ingresa a tu cuenta para continuar.</div>

            <div className="d-flex justify-content-center mb-3">
              <div className="seg">
                <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError('') }}>Ingresar</button>
                <button className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError('') }}>Crear cuenta</button>
              </div>
            </div>

            <div className="d-flex flex-column gap-2" onKeyDown={onKey}>
              {mode === 'signup' && (
                <>
                  <div>
                    <label className="form-label">Nombre completo</label>
                    <input className="form-control" value={f.nombre} onChange={set('nombre')} autoComplete="name" />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label">DNI</label>
                      <input className="form-control" value={f.dni} onChange={set('dni')} inputMode="numeric" maxLength={8} placeholder="8 dígitos" />
                    </div>
                    <div className="col-6">
                      <label className="form-label">Teléfono</label>
                      <input className="form-control" value={f.telefono} onChange={set('telefono')} inputMode="tel" placeholder="999 999 999" />
                    </div>
                  </div>
                </>
              )}
              <div>
                <label className="form-label">Correo</label>
                <input className="form-control" type="email" value={f.email} onChange={set('email')} autoComplete="email" />
              </div>
              <div>
                <label className="form-label">Contraseña</label>
                <input className="form-control" type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'signup' ? 'Mínimo 6 caracteres' : ''} />
              </div>
              {mode === 'signup' && (
                <>
                  <div>
                    <label className="form-label">Tipo de cuenta</label>
                    <select className="form-select" value={f.rol} onChange={set('rol')}>
                      <option value="cliente">Cliente (conductor)</option>
                      <option value="empleado">Empleado</option>
                    </select>
                  </div>
                  {f.rol === 'empleado' && (
                    <div>
                      <label className="form-label">Código de empleado</label>
                      <input className="form-control" type="password" value={f.staffCode} onChange={set('staffCode')} />
                    </div>
                  )}
                  {f.rol === 'cliente' && (
                    <label className="check-2fa">
                      <input
                        type="checkbox"
                        checked={f.dosPasos}
                        onChange={(e) => setF((p) => ({ ...p, dosPasos: e.target.checked }))}
                      />
                      <span className="check-2fa-box"><IcShieldCheck /></span>
                      <span>
                        <strong>Activar verificación en dos pasos</strong>
                        <span className="feature-note d-block">Cada vez que inicies sesión, te pediremos un código enviado a tu correo.</span>
                      </span>
                    </label>
                  )}
                </>
              )}
              {error && <div className="auth-error">{error}</div>}
              <button className="btn btn-red btn-shine mt-2" disabled={busy} onClick={submit}>
                {busy ? 'Un momento…' : mode === 'login' ? 'Ingresar' : 'Crear cuenta'}
              </button>
              <button className="btn-link-back" onClick={() => (initialMode ? onBackToLanding?.() : setStep('welcome'))} type="button">‹ Volver</button>
              <div className="feature-note text-center mt-1">
                Tus datos se guardan solo en este dispositivo.
              </div>
            </div>
          </div>
        )}

        {step === 'verify' && pendingUser && (
          <div className="auth-form-step">
            <div className="verify-icon"><IcMail /></div>
            <h2 className="h5 text-center mb-1">Verifica tu correo</h2>
            <p className="auth-tagline">
              Enviamos un código de 6 dígitos a <strong>{pendingUser.email}</strong>.
            </p>

            {verifyInfo?.demo && (
              <div className="demo-code-box">
                <div className="feature-note mb-1">
                  Modo de prueba: no configuraste el envío real de correos (ver <code>README_2FA.md</code>),
                  así que te mostramos el código aquí mismo:
                </div>
                <div className="demo-code">{verifyInfo.code}</div>
              </div>
            )}

            <div className="d-flex flex-column gap-2 mt-2" onKeyDown={onKeyVerify}>
              <div>
                <label className="form-label">Código de verificación</label>
                <input
                  className="form-control code-input"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  autoFocus
                />
              </div>
              {verifyError && <div className="auth-error">{verifyError}</div>}
              <button className="btn btn-red btn-shine mt-1" disabled={verifyBusy || codigo.length !== 6} onClick={confirmarCodigo}>
                Confirmar y entrar
              </button>
              <button
                className="btn btn-outline-soft btn-sm"
                disabled={cooldown > 0 || verifyBusy}
                onClick={() => pedirCodigo(pendingUser)}
              >
                {cooldown > 0 ? `Reenviar código (${cooldown}s)` : 'Reenviar código'}
              </button>
              <button className="btn-link-back" onClick={cancelarVerify} type="button">‹ Usar otra cuenta</button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
