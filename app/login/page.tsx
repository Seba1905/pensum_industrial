"use client"
import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const roleLabels: Record<string, string> = {
  estudiante: 'Estudiante',
  profesor: 'Profesor',
  admin: 'Administrador',
}

const roleDashboard: Record<string, string> = {
  estudiante: '/dashboard/estudiante',
  profesor: '/dashboard/profesor',
  admin: '/dashboard/admin',
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const role = searchParams.get('role') || 'estudiante'

  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [cedula, setCedula] = useState('')
  const [password, setPassword] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { data, error: dbError } = await supabase
        .from('users')
        .select('id, name, cedula, role, carrera_id, semestre_actual')
        .eq('cedula', cedula.trim())
        .eq('password', password)
        .eq('role', role)
        .single()

      if (dbError || !data) {
        setError('Cédula o contraseña incorrectos.')
        setLoading(false)
        return
      }

      sessionStorage.setItem('user', JSON.stringify(data))
      router.push(roleDashboard[role] || '/')

    } catch {
      setError('Ocurrió un error. Intenta de nuevo.')
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=DM+Sans:wght@300;400;500&display=swap');
        * { margin: 0; padding: 0; box-sizing: border-box; }
        .login-page {
          min-height: 100vh;
          background: #F7F8FA;
          font-family: 'DM Sans', sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
        }
        .login-card {
          width: 100%;
          max-width: 400px;
          background: #fff;
          border: 1.5px solid #E4E8F0;
          border-radius: 16px;
          padding: 40px 36px;
        }
        .back-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          color: #8A9CC0;
          text-decoration: none;
          cursor: pointer;
          background: none;
          border: none;
          font-family: 'DM Sans', sans-serif;
          padding: 0;
          margin-bottom: 28px;
          transition: color .2s;
        }
        .back-btn:hover { color: #2B5BBF; }
        .role-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #EEF4FF;
          color: #2B5BBF;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: .06em;
          text-transform: uppercase;
          padding: 4px 10px;
          border-radius: 100px;
          margin-bottom: 14px;
        }
        .role-badge::before {
          content: '';
          width: 5px;
          height: 5px;
          background: #2B5BBF;
          border-radius: 50%;
        }
        .card-title {
          font-family: 'Playfair Display', serif;
          font-size: 26px;
          font-weight: 700;
          color: #0F2560;
          margin-bottom: 6px;
        }
        .card-subtitle { font-size: 13px; color: #8A9CC0; margin-bottom: 32px; }
        .field { margin-bottom: 18px; }
        .field label {
          display: block;
          font-size: 11px;
          font-weight: 500;
          color: #4A6090;
          letter-spacing: .06em;
          text-transform: uppercase;
          margin-bottom: 7px;
        }
        .input-wrap { position: relative; }
        .input-wrap input {
          width: 100%;
          padding: 12px 16px 12px 42px;
          background: #F7F8FA;
          border: 1.5px solid #E4E8F0;
          border-radius: 10px;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          color: #0F2560;
          outline: none;
          transition: border .2s, box-shadow .2s;
        }
        .input-wrap input::placeholder { color: #B0C0DC; }
        .input-wrap input:focus {
          border-color: #2B5BBF;
          background: #fff;
          box-shadow: 0 0 0 3px rgba(43,91,191,.08);
        }
        .input-icon {
          position: absolute;
          left: 13px;
          top: 50%;
          transform: translateY(-50%);
          color: #B0C0DC;
          pointer-events: none;
        }
        .eye-btn {
          position: absolute;
          right: 13px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          cursor: pointer;
          color: #B0C0DC;
          padding: 0;
          display: flex;
          transition: color .2s;
        }
        .eye-btn:hover { color: #2B5BBF; }
        .error-msg {
          background: #FEE8E8;
          border: 1px solid #FBBCBC;
          color: #C0392B;
          font-size: 13px;
          padding: 10px 14px;
          border-radius: 8px;
          margin-bottom: 18px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .btn-submit {
          width: 100%;
          padding: 13px;
          background: #2B5BBF;
          color: #fff;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          font-weight: 500;
          border: none;
          border-radius: 10px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: background .2s, transform .15s, box-shadow .2s;
          box-shadow: 0 4px 14px rgba(43,91,191,.25);
          margin-top: 8px;
        }
        .btn-submit:hover:not(:disabled) {
          background: #1A3A8F;
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(43,91,191,.35);
        }
        .btn-submit:disabled { opacity: .7; cursor: not-allowed; }
        .spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin .7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div className="login-card">
        <button className="back-btn" onClick={() => router.push('/')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
          Volver
        </button>

        <div className="role-badge">{roleLabels[role] || role}</div>
        <h1 className="card-title">Iniciar sesión</h1>
        <p className="card-subtitle">Ingresa tus credenciales para continuar</p>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Cédula</label>
            <div className="input-wrap">
              <svg className="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="2" y="5" width="20" height="14" rx="2"/>
                <path d="M16 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"/>
                <path d="M8 10h.01M8 14h8"/>
              </svg>
              <input
                type="text"
                placeholder="Ej: 1062955748"
                value={cedula}
                onChange={e => setCedula(e.target.value)}
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div className="field">
            <label>Contraseña</label>
            <div className="input-wrap">
              <svg className="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="3" y="11" width="18" height="11" rx="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <input
                type={showPass ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <button type="button" className="eye-btn" onClick={() => setShowPass(!showPass)}>
                {showPass
                  ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                }
              </button>
            </div>
          </div>

          {error && (
            <div className="error-msg">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {error}
            </div>
          )}

          <button type="submit" className="btn-submit" disabled={loading}>
            {loading
              ? <><div className="spinner"/> Verificando...</>
              : <>Ingresar <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></>
            }
          </button>
        </form>
      </div>
    </main>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}