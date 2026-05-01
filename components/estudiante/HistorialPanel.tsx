"use client"
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

interface User { id: string; carrera_id: string; semestre_actual: number }
interface Materia { id: string; nombre: string; creditos: number; semestre: number }
interface Matricula { materia_id: string; nota: number | null; estado: string; semestre: number }

export default function HistorialPanel({ user }: { user: User }) {
  const [matriculas, setMatriculas] = useState<Matricula[]>([])
  const [materias, setMaterias] = useState<Materia[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchData() }, [])

  async function fetchData() {
    setLoading(true)
    const [{ data: mtrls }, { data: mats }] = await Promise.all([
      supabase.from('matriculas').select('*').eq('estudiante_id', user.id).order('semestre'),
      supabase.from('materias').select('*').eq('carrera_id', user.carrera_id),
    ])
    setMatriculas(mtrls || [])
    setMaterias(mats || [])
    setLoading(false)
  }

  function getMateria(id: string) { return materias.find(m => m.id === id) }

  // Agrupar por semestre
  const porSemestre: Record<number, Matricula[]> = {}
  for (const m of matriculas) {
    if (!porSemestre[m.semestre]) porSemestre[m.semestre] = []
    porSemestre[m.semestre].push(m)
  }

  const semestres = Object.keys(porSemestre).map(Number).sort((a, b) => b - a)

  // Stats globales
  const conNota = matriculas.filter(m => m.nota !== null)
  const promedioGlobal = conNota.length > 0
    ? (conNota.reduce((a, m) => a + (m.nota || 0), 0) / conNota.length)
    : null
  const aprobadas = matriculas.filter(m => m.estado === 'aprobada').length
  const reprobadas = matriculas.filter(m => m.estado === 'reprobada').length
  const creditosAcumulados = matriculas
    .filter(m => m.estado === 'aprobada')
    .reduce((a, m) => a + (getMateria(m.materia_id)?.creditos || 0), 0)

  if (loading) return <div style={{ padding: '48px', textAlign: 'center', color: '#B0C0DC' }}>Cargando...</div>

  return (
    <div>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        .panel-title { font-size:20px; font-weight:600; color:#0F2560; margin-bottom:4px; }
        .panel-subtitle { font-size:13px; color:#8A9CC0; margin-bottom:28px; }
        .stats-row { display:flex; gap:12px; margin-bottom:32px; }
        .stat-card { background:#fff; border:1.5px solid #E4E8F0; border-radius:10px; padding:16px 20px; flex:1; }
        .stat-val { font-size:24px; font-weight:700; color:#0F2560; }
        .stat-val.good { color:#1A7A4A; }
        .stat-val.bad { color:#C0392B; }
        .stat-lbl { font-size:11px; color:#8A9CC0; margin-top:3px; }
        .sem-block { margin-bottom:24px; }
        .sem-header {
          display:flex; align-items:center; justify-content:space-between;
          padding:12px 18px; background:#fff; border:1.5px solid #E4E8F0;
          border-radius:10px 10px 0 0; border-bottom:none;
        }
        .sem-title { font-size:13px; font-weight:600; color:#0F2560; }
        .sem-promedio { font-size:12px; }
        .sem-body { border:1.5px solid #E4E8F0; border-radius:0 0 10px 10px; overflow:hidden; }
        .nota-row { display:flex; align-items:center; justify-content:space-between; padding:12px 18px; border-bottom:1px solid #F0F4FB; background:#fff; }
        .nota-row:last-child { border-bottom:none; }
        .nota-name { font-size:13px; font-weight:500; color:#0F2560; }
        .nota-meta { font-size:11px; color:#B0C0DC; margin-top:2px; }
        .nota-right { display:flex; align-items:center; gap:10px; }
        .nota-val { font-size:15px; font-weight:700; }
        .nota-val.aprobada { color:#1A7A4A; }
        .nota-val.reprobada { color:#C0392B; }
        .nota-val.activa { color:#2B5BBF; }
        .nota-val.sin { color:#C5D0E8; }
        .estado-badge { font-size:10px; font-weight:500; padding:2px 8px; border-radius:100px; }
        .estado-aprobada { background:#E8F8F0; color:#1A7A4A; }
        .estado-reprobada { background:#FEE8E8; color:#C0392B; }
        .estado-activa { background:#EEF4FF; color:#2B5BBF; }
        .empty-state { padding:48px; text-align:center; color:#B0C0DC; font-size:14px; border:1.5px dashed #D8E4F8; border-radius:12px; }
      `}</style>

      <div className="panel-title">Historial de Notas</div>
      <div className="panel-subtitle">Tu registro académico completo por semestre</div>

      {/* Stats globales */}
      <div className="stats-row">
        <div className="stat-card">
          <div className={`stat-val ${promedioGlobal !== null ? (promedioGlobal >= 3 ? 'good' : 'bad') : ''}`}>
            {promedioGlobal !== null ? promedioGlobal.toFixed(2) : '—'}
          </div>
          <div className="stat-lbl">Promedio general</div>
        </div>
        <div className="stat-card">
          <div className="stat-val good">{aprobadas}</div>
          <div className="stat-lbl">Aprobadas</div>
        </div>
        <div className="stat-card">
          <div className="stat-val bad">{reprobadas}</div>
          <div className="stat-lbl">Reprobadas</div>
        </div>
        <div className="stat-card">
          <div className="stat-val">{creditosAcumulados}</div>
          <div className="stat-lbl">Créditos acumulados</div>
        </div>
      </div>

      {matriculas.length === 0 ? (
        <div className="empty-state">No tienes matrículas registradas aún</div>
      ) : (
        semestres.map(sem => {
          const mats = porSemestre[sem]
          const conNota = mats.filter(m => m.nota !== null)
          const promSem = conNota.length > 0
            ? (conNota.reduce((a, m) => a + (m.nota || 0), 0) / conNota.length)
            : null

          return (
            <div key={sem} className="sem-block">
              <div className="sem-header">
                <span className="sem-title">Semestre {sem}</span>
                <span className="sem-promedio" style={{ color: promSem === null ? '#B0C0DC' : promSem >= 3 ? '#1A7A4A' : '#C0392B', fontWeight: 600 }}>
                  {promSem !== null ? `Promedio: ${promSem.toFixed(2)}` : 'Sin notas aún'}
                </span>
              </div>
              <div className="sem-body">
                {mats.map(m => {
                  const mat = getMateria(m.materia_id)
                  return (
                    <div key={m.materia_id + sem} className="nota-row">
                      <div>
                        <div className="nota-name">{mat?.nombre || '—'}</div>
                        <div className="nota-meta">{mat?.creditos} créditos</div>
                      </div>
                      <div className="nota-right">
                        {m.nota !== null ? (
                          <span className={`nota-val ${m.nota >= 3 ? 'aprobada' : 'reprobada'}`}>
                            {m.nota.toFixed(1)}
                          </span>
                        ) : (
                          <span className="nota-val sin">—</span>
                        )}
                        <span className={`estado-badge estado-${m.estado}`}>{m.estado}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}