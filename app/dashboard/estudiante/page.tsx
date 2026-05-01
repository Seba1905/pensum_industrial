"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import MatricularPanel from '@/components/estudiante/MatricularPanel'
import HistorialPanel from '@/components/estudiante/HistorialPanel'
import GrafoPanel from '@/components/estudiante/GrafoPanel'

interface User {
  id: string; name: string; cedula: string; carrera_id: string; semestre_actual: number
}

const navItems = [
  {
    key: 'matricular',
    label: 'Mis Materias',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
        <path d="M6 12v5c3 3 9 3 12 0v-5"/>
      </svg>
    ),
  },
  {
    key: 'historial',
    label: 'Historial de Notas',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
        <path d="M3 9h18M9 21V9"/>
      </svg>
    ),
  },
  {
    key: 'grafo',
    label: 'Mi Progreso',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/>
        <path d="M7 12h10M19 7v10"/>
      </svg>
    ),
  },
]

export default function EstudianteDashboard() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [active, setActive] = useState('grafo')
  const [promedio, setPromedio] = useState<number | null>(null)
  const [loadingPromedio, setLoadingPromedio] = useState(true)
  const [showOverlay, setShowOverlay] = useState(true)

  useEffect(() => {
    const stored = sessionStorage.getItem('user')
    if (!stored) { router.push('/'); return }
    const u = JSON.parse(stored)
    setUser(u)
    fetchPromedio(u.id)
  }, [])

  async function fetchPromedio(userId: string) {
    setLoadingPromedio(true)
    const { data } = await supabase
      .from('matriculas')
      .select('nota')
      .eq('estudiante_id', userId)
      .not('nota', 'is', null)

    if (data && data.length > 0) {
      const prom = data.reduce((a, m) => a + (m.nota || 0), 0) / data.length
      setPromedio(prom)
      // Si está suspendido forzar vista de grafo
      if (prom < 3.0) setActive('grafo')
    }
    setLoadingPromedio(false)
  }

  const suspendido = promedio !== null && promedio < 3.0

  function handleNav(key: string) {
    if (suspendido && key !== 'grafo') {
      setShowOverlay(true)
      return
    }
    if (key !== 'grafo') setShowOverlay(true) // reset para cuando vuelva
    setActive(key)
  }

  if (!user || loadingPromedio) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F7F8FA', fontFamily: "'DM Sans', sans-serif", color: '#B0C0DC', fontSize: '14px' }}>
      Cargando...
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#F7F8FA', fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Playfair+Display:wght@700&display=swap');
        * { margin:0; padding:0; box-sizing:border-box; }
        .navbar {
          position:sticky; top:0; z-index:100;
          background:rgba(255,255,255,0.92); backdrop-filter:blur(10px);
          border-bottom:1.5px solid #E4E8F0;
          display:flex; align-items:center; padding:0 32px; height:58px; gap:8px;
        }
        .nav-brand { font-size:14px; font-weight:600; color:#0F2560; margin-right:16px; white-space:nowrap; }
        .nav-brand span { color:#2B5BBF; }
        .nav-divider { width:1px; height:20px; background:#E4E8F0; margin-right:16px; }
        .nav-btn {
          display:flex; align-items:center; gap:6px; padding:7px 14px;
          border-radius:8px; border:none; background:none;
          font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500;
          color:#4A6090; transition:background .15s, color .15s; white-space:nowrap;
        }
        .nav-btn.clickable { cursor:pointer; }
        .nav-btn.clickable:hover { background:#EEF4FF; color:#2B5BBF; }
        .nav-btn.active { background:#EEF4FF; color:#2B5BBF; }
        .nav-btn.disabled-nav { opacity:.35; cursor:not-allowed; }
        .nav-user { margin-left:auto; display:flex; align-items:center; gap:10px; font-size:13px; color:#4A6090; }
        .nav-avatar { width:30px; height:30px; border-radius:50%; background:#2B5BBF; color:#fff; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:600; }
        .nav-logout { display:flex; align-items:center; gap:6px; padding:7px 14px; border-radius:8px; border:none; background:none; cursor:pointer; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; color:#8A9CC0; transition:background .15s, color .15s; }
        .nav-logout:hover { background:#FEE8E8; color:#C0392B; }
        .content { max-width:1100px; margin:0 auto; padding:40px 32px; }
        .breadcrumb { font-size:12px; color:#B0C0DC; margin-bottom:24px; display:flex; align-items:center; gap:6px; }
        .breadcrumb span { color:#4A6090; font-weight:500; }

        /* Overlay de suspensión */
        .suspension-overlay {
          position:fixed; inset:0; z-index:500;
          display:flex; align-items:center; justify-content:center;
          pointer-events:none;
        }
        .suspension-backdrop {
          position:absolute; inset:0;
          background:rgba(15,37,96,0.72);
          backdrop-filter:blur(6px);
          pointer-events:all;
        }
        .suspension-card {
          position:relative; z-index:1;
          background:#fff; border-radius:20px;
          padding:48px 52px; max-width:520px; width:90%;
          text-align:center;
          box-shadow:0 24px 80px rgba(0,0,0,.3);
          pointer-events:all;
          animation: fadeUp .4s ease both;
        }
        @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
        .suspension-icon {
          width:72px; height:72px; border-radius:50%;
          background:#FEE8E8; display:flex; align-items:center; justify-content:center;
          margin:0 auto 24px;
        }
        .suspension-title {
          font-family:'Playfair Display',serif;
          font-size:24px; font-weight:700; color:#0F2560;
          margin-bottom:12px; line-height:1.3;
        }
        .suspension-body {
          font-size:14px; color:#8A9CC0; line-height:1.7; margin-bottom:28px;
        }
        .suspension-promedio {
          display:inline-flex; align-items:center; gap:8px;
          background:#FEE8E8; color:#C0392B;
          font-size:14px; font-weight:600;
          padding:8px 20px; border-radius:100px; margin-bottom:28px;
        }
        .suspension-divider { height:1px; background:#F0F4FB; margin:0 -52px 24px; }
        .suspension-allowed {
          font-size:12px; color:#B0C0DC; margin-bottom:16px;
        }
        .btn-grafo {
          display:inline-flex; align-items:center; gap:8px;
          padding:12px 28px; background:#2B5BBF; color:#fff;
          border:none; border-radius:10px; font-family:'DM Sans',sans-serif;
          font-size:14px; font-weight:500; cursor:pointer;
          transition:background .2s; margin-bottom:16px;
        }
        .btn-grafo:hover { background:#1A3A8F; }
        .btn-logout-suspension {
          display:block; width:100%; padding:10px;
          background:none; border:1.5px solid #E4E8F0;
          border-radius:10px; font-family:'DM Sans',sans-serif;
          font-size:13px; color:#8A9CC0; cursor:pointer;
          transition:border-color .2s, color .2s;
        }
        .btn-logout-suspension:hover { border-color:#FBBCBC; color:#C0392B; }
      `}</style>

      {/* Overlay de suspensión académica */}
      {suspendido && showOverlay && (
        <div className="suspension-overlay">
          <div className="suspension-backdrop" />
          <div className="suspension-card">
            <div className="suspension-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#C0392B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>

            <div className="suspension-promedio">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              Promedio acumulado: {promedio?.toFixed(2)}
            </div>

            <div className="suspension-title">
              Lo sentimos, {user.name.split(' ')[0]}
            </div>

            <div className="suspension-body">
              Tu promedio acumulado no cumple el mínimo requerido de <strong>3.0</strong> para continuar activo en la carrera. Tu cuenta ha sido suspendida temporalmente.
              <br /><br />
              Por favor, comunícate con la dirección académica para conocer las opciones disponibles.
            </div>

            <div className="suspension-divider" />

            <div className="suspension-allowed">Solo puedes acceder a:</div>
            <button className="btn-grafo" onClick={() => { setActive('grafo'); setShowOverlay(false) }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/>
                <path d="M7 12h10M19 7v10"/>
              </svg>
              Ver mi progreso académico
            </button>
            <button className="btn-logout-suspension" onClick={() => { sessionStorage.clear(); router.push('/') }}>
              Cerrar sesión
            </button>
          </div>
        </div>
      )}

      {/* Navbar */}
      <nav className="navbar">
        <div className="nav-brand">Plataforma <span>Académica</span></div>
        <div className="nav-divider" />

        {navItems.map(item => {
          const bloqueado = suspendido && item.key !== 'grafo'
          return (
            <button
              key={item.key}
              className={`nav-btn ${bloqueado ? 'disabled-nav' : 'clickable'} ${active === item.key ? 'active' : ''}`}
              onClick={() => handleNav(item.key)}
              title={bloqueado ? 'No disponible — cuenta suspendida' : ''}
            >
              {item.icon}
              {item.label}
            </button>
          )
        })}

        <div className="nav-user">
          <div className="nav-avatar">{user.name.charAt(0).toUpperCase()}</div>
          <span style={{ fontWeight: 500, color: '#0F2560' }}>{user.name}</span>
        </div>

        <button className="nav-logout" onClick={() => { sessionStorage.clear(); router.push('/') }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
          </svg>
          Salir
        </button>
      </nav>

      {/* Contenido */}
      <main className="content">
        <div className="breadcrumb">
          Estudiante /&nbsp;<span>{navItems.find(n => n.key === active)?.label}</span>
        </div>
        {active === 'matricular' && !suspendido && <MatricularPanel user={user} />}
        {active === 'historial' && !suspendido && <HistorialPanel user={user} />}
        {active === 'grafo' && <GrafoPanel user={user} />}
      </main>
    </div>
  )
}