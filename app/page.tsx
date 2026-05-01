"use client"
import { useRouter } from 'next/navigation'

const roles = [
  {
    key: 'estudiante',
    label: 'Estudiante',
    description: 'Consulta tus notas y materias disponibles',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
        <path d="M6 12v5c3 3 9 3 12 0v-5"/>
      </svg>
    ),
  },
  {
    key: 'profesor',
    label: 'Profesor',
    description: 'Registra y gestiona las notas de tus estudiantes',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="3" width="20" height="14" rx="2"/>
        <path d="M8 21h8M12 17v4"/>
        <path d="M7 8h10M7 12h6"/>
      </svg>
    ),
  },
  {
    key: 'admin',
    label: 'Administrador',
    description: 'Gestiona usuarios, materias y la plataforma',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4"/>
        <path d="M12 14c-5 0-8 2-8 3v1h16v-1c0-1-3-3-8-3z"/>
        <path d="M18 3l2 2-6 6-3-3 6-5z" fill="none"/>
        <path d="M17 6l1 1"/>
      </svg>
    ),
  },
]

export default function RoleSelectPage() {
  const router = useRouter()

  return (
    <main style={{
      minHeight: '100vh',
      background: '#F7F8FA',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'DM Sans', sans-serif",
      padding: '24px',
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        * { margin: 0; padding: 0; box-sizing: border-box; }

        .role-card {
          background: #fff;
          border: 1.5px solid #E4E8F0;
          border-radius: 14px;
          padding: 32px 28px;
          cursor: pointer;
          display: flex;
          align-items: flex-start;
          gap: 20px;
          transition: border-color .2s, box-shadow .2s, transform .15s;
          text-align: left;
        }
        .role-card:hover {
          border-color: #2B5BBF;
          box-shadow: 0 4px 20px rgba(43,91,191,.1);
          transform: translateY(-2px);
        }
        .role-icon {
          width: 52px;
          height: 52px;
          border-radius: 12px;
          background: #EEF4FF;
          color: #2B5BBF;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .role-label {
          font-size: 16px;
          font-weight: 600;
          color: #0F2560;
          margin-bottom: 4px;
        }
        .role-desc {
          font-size: 13px;
          color: #8A9CC0;
          line-height: 1.5;
        }
        .arrow {
          margin-left: auto;
          color: #C5D0E8;
          align-self: center;
          flex-shrink: 0;
          transition: color .2s, transform .2s;
        }
        .role-card:hover .arrow {
          color: #2B5BBF;
          transform: translateX(4px);
        }
      `}</style>

      <div style={{ width: '100%', maxWidth: '420px' }}>
        {/* Header */}
        <div style={{ marginBottom: '40px' }}>
          <p style={{ fontSize: '12px', fontWeight: 500, letterSpacing: '.1em', textTransform: 'uppercase', color: '#8A9CC0', marginBottom: '10px' }}>
            Plataforma Académica
          </p>
          <h1 style={{ fontSize: '26px', fontWeight: 600, color: '#0F2560', marginBottom: '8px' }}>
            ¿Cómo deseas ingresar?
          </h1>
          <p style={{ fontSize: '14px', color: '#8A9CC0' }}>
            Selecciona tu rol para continuar
          </p>
        </div>

        {/* Role cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {roles.map((role) => (
            <div
              key={role.key}
              className="role-card"
              onClick={() => router.push(`/login?role=${role.key}`)}
            >
              <div className="role-icon">{role.icon}</div>
              <div>
                <div className="role-label">{role.label}</div>
                <div className="role-desc">{role.description}</div>
              </div>
              <svg className="arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6"/>
              </svg>
            </div>
          ))}
        </div>

        {/* Footer */}
        <p style={{ textAlign: 'center', fontSize: '12px', color: '#C5D0E8', marginTop: '40px' }}>
          © 2026 — Teoría de Grafos · Proyecto Universitario
        </p>
      </div>
    </main>
  )
}