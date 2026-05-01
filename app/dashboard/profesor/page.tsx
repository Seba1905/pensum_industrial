"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import MateriasProfesorPanel from '@/components/profesor/MateriasProfesorPanel'

interface User { id: string; name: string; cedula: string }

export default function ProfesorDashboard() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    const stored = sessionStorage.getItem('user')
    if (!stored) { router.push('/'); return }
    setUser(JSON.parse(stored))
  }, [])

  if (!user) return null

  return (
    <div style={{ minHeight: '100vh', background: '#F7F8FA', fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        * { margin:0; padding:0; box-sizing:border-box; }
        .navbar {
          position:sticky; top:0; z-index:100;
          background:rgba(255,255,255,0.92); backdrop-filter:blur(10px);
          border-bottom:1.5px solid #E4E8F0;
          display:flex; align-items:center; padding:0 32px; height:58px; gap:12px;
        }
        .nav-brand { font-size:14px; font-weight:600; color:#0F2560; margin-right:16px; }
        .nav-brand span { color:#2B5BBF; }
        .nav-divider { width:1px; height:20px; background:#E4E8F0; }
        .nav-title { font-size:13px; font-weight:500; color:#4A6090; }
        .nav-user { margin-left:auto; display:flex; align-items:center; gap:10px; font-size:13px; color:#4A6090; }
        .nav-avatar { width:30px; height:30px; border-radius:50%; background:#2B5BBF; color:#fff; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:600; }
        .nav-logout { display:flex; align-items:center; gap:6px; padding:7px 14px; border-radius:8px; border:none; background:none; cursor:pointer; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; color:#8A9CC0; transition:background .15s, color .15s; }
        .nav-logout:hover { background:#FEE8E8; color:#C0392B; }
        .content { max-width:1100px; margin:0 auto; padding:40px 32px; }
      `}</style>

      <nav className="navbar">
        <div className="nav-brand">Plataforma <span>Académica</span></div>
        <div className="nav-divider" />
        <div className="nav-title">Panel del Profesor</div>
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

      <main className="content">
        <MateriasProfesorPanel user={user} />
      </main>
    </div>
  )
}