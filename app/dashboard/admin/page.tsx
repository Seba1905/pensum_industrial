"use client"
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import EstudiantesPanel from '@/components/admin/EstudiantesPanel'
import ProfesoresPanel from '@/components/admin/ProfesoresPanel'
import CarrerasPanel from '@/components/admin/CarrerasPanel'
import MateriasPanel from '@/components/admin/MateriasPanel'

const navItems = [
  {
    key: 'usuarios',
    label: 'Usuarios',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
    ),
    sub: ['Estudiantes', 'Profesores'],
  },
  {
    key: 'academico',
    label: 'Académico',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
        <path d="M6 12v5c3 3 9 3 12 0v-5"/>
      </svg>
    ),
    sub: ['Carreras', 'Materias'],
  },
  {
    key: 'reportes',
    label: 'Reportes',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
        <path d="M3 9h18M9 21V9"/>
      </svg>
    ),
    sub: ['Pensum', 'Estudiantes por semestre', 'Grafo de progreso'],
  },
]

function EmptyState({ label }: { label: string }) {
  return (
    <div style={{ padding: '48px', textAlign: 'center', color: '#B0C0DC', fontSize: '14px', border: '1.5px dashed #D8E4F8', borderRadius: '12px' }}>
      {label}
    </div>
  )
}

const viewMap: Record<string, React.ReactNode> = {
  'Estudiantes': <EstudiantesPanel />,
  'Profesores': <ProfesoresPanel />,
  'Carreras': <CarrerasPanel />,
  'Materias': <MateriasPanel />,
  'Pensum': <EmptyState label="Próximamente — Pensum por carrera" />,
  'Estudiantes por semestre': <EmptyState label="Próximamente — Estudiantes por semestre" />,
  'Grafo de progreso': <EmptyState label="Próximamente — Grafo de progreso" />,
}

export default function AdminDashboard() {
  const router = useRouter()
  const [activeSection, setActiveSection] = useState('Estudiantes')
  const [openMenu, setOpenMenu] = useState<string | null>(null)

  function handleNav(sub: string) {
    setActiveSection(sub)
    setOpenMenu(null)
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F7F8FA', fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        * { margin: 0; padding: 0; box-sizing: border-box; }
        .navbar {
          position: sticky; top: 0; z-index: 100;
          background: rgba(255,255,255,0.92);
          backdrop-filter: blur(10px);
          border-bottom: 1.5px solid #E4E8F0;
          display: flex; align-items: center;
          padding: 0 32px; height: 58px; gap: 8px;
        }
        .nav-brand { font-size: 14px; font-weight: 600; color: #0F2560; margin-right: 24px; white-space: nowrap; }
        .nav-brand span { color: #2B5BBF; }
        .nav-divider { width: 1px; height: 20px; background: #E4E8F0; margin-right: 16px; }
        .nav-item { position: relative; }
        .nav-btn {
          display: flex; align-items: center; gap: 6px;
          padding: 7px 14px; border-radius: 8px; border: none; background: none;
          cursor: pointer; font-family: 'DM Sans', sans-serif; font-size: 13px;
          font-weight: 500; color: #4A6090; transition: background .15s, color .15s; white-space: nowrap;
        }
        .nav-btn:hover, .nav-btn.active { background: #EEF4FF; color: #2B5BBF; }
        .nav-chevron { transition: transform .2s; }
        .nav-chevron.open { transform: rotate(180deg); }
        .dropdown {
          position: absolute; top: calc(100% + 8px); left: 0;
          background: #fff; border: 1.5px solid #E4E8F0; border-radius: 10px;
          box-shadow: 0 8px 24px rgba(0,0,0,.08); min-width: 200px; overflow: hidden;
          animation: dropIn .15s ease;
        }
        @keyframes dropIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
        .dropdown-item {
          display: block; width: 100%; padding: 11px 16px;
          background: none; border: none; text-align: left;
          font-family: 'DM Sans', sans-serif; font-size: 13px;
          color: #4A6090; cursor: pointer; transition: background .15s, color .15s;
        }
        .dropdown-item:hover { background: #F0F5FF; color: #2B5BBF; }
        .dropdown-item.active { color: #2B5BBF; font-weight: 500; background: #EEF4FF; }
        .nav-logout {
          margin-left: auto; display: flex; align-items: center; gap: 6px;
          padding: 7px 14px; border-radius: 8px; border: none; background: none;
          cursor: pointer; font-family: 'DM Sans', sans-serif; font-size: 13px;
          font-weight: 500; color: #8A9CC0; transition: background .15s, color .15s;
        }
        .nav-logout:hover { background: #FEE8E8; color: #C0392B; }
        .content { max-width: 1100px; margin: 0 auto; padding: 40px 32px; }
        .breadcrumb { font-size: 12px; color: #B0C0DC; margin-bottom: 24px; display: flex; align-items: center; gap: 6px; }
        .breadcrumb span { color: #4A6090; font-weight: 500; }
      `}</style>

      <nav className="navbar" onClick={(e) => {
        if (!(e.target as HTMLElement).closest('.nav-item')) setOpenMenu(null)
      }}>
        <div className="nav-brand">Plataforma <span>Académica</span></div>
        <div className="nav-divider" />

        {navItems.map((item) => (
          <div key={item.key} className="nav-item">
            <button
              className={`nav-btn ${openMenu === item.key ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === item.key ? null : item.key)}
            >
              {item.icon}
              {item.label}
              <svg className={`nav-chevron ${openMenu === item.key ? 'open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M6 9l6 6 6-6"/>
              </svg>
            </button>

            {openMenu === item.key && (
              <div className="dropdown">
                {item.sub.map((sub) => (
                  <button
                    key={sub}
                    className={`dropdown-item ${activeSection === sub ? 'active' : ''}`}
                    onClick={() => handleNav(sub)}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        <button className="nav-logout" onClick={() => router.push('/')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
          </svg>
          Salir
        </button>
      </nav>

      <main className="content">
        <div className="breadcrumb">
          Admin /&nbsp;<span>{activeSection}</span>
        </div>
        {viewMap[activeSection]}
      </main>
    </div>
  )
}