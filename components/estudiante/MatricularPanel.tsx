"use client"
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

interface User { id: string; carrera_id: string; semestre_actual: number }
interface Materia { id: string; nombre: string; semestre: number; creditos: number; carrera_id: string }
interface Matricula { materia_id: string; estado: string; semestre: number; nota: number | null }
interface Prereq { materia_id: string; prerrequisito_id: string }

export default function MatricularPanel({ user }: { user: User }) {
  const [materias, setMaterias] = useState<Materia[]>([])
  const [matriculas, setMatriculas] = useState<Matricula[]>([])
  const [prereqs, setPrereqs] = useState<Prereq[]>([])
  const [profesores, setProfesores] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')

  const [semActual, setSemActual] = useState(user.semestre_actual)
  const esPrimerSemestre = semActual === 1

  useEffect(() => { fetchSemestre(); fetchData() }, [])

  async function fetchSemestre() {
    const { data } = await supabase
      .from('users').select('semestre_actual').eq('id', user.id).single()
    if (data) {
      setSemActual(data.semestre_actual)
      const stored = sessionStorage.getItem('user')
      if (stored) {
        const u = JSON.parse(stored)
        sessionStorage.setItem('user', JSON.stringify({ ...u, semestre_actual: data.semestre_actual }))
      }
    }
  }

  async function fetchData() {
    setLoading(true)

    const [{ data: mats }, { data: mtrls }, { data: prereqsData }, { data: profMaterias }] = await Promise.all([
      supabase.from('materias').select('*').eq('carrera_id', user.carrera_id).order('semestre'),
      supabase.from('matriculas').select('*').eq('estudiante_id', user.id),
      supabase.from('prerrequisitos').select('*'),
      supabase.from('profesor_materias').select('materia_id, profesor_id'),
    ])

    setMaterias(mats || [])
    setMatriculas(mtrls || [])
    setPrereqs(prereqsData || [])

    // Nombres de profesores
    if (profMaterias && profMaterias.length > 0) {
      const profIds = [...new Set(profMaterias.map((pm: any) => pm.profesor_id))]
      const { data: profs } = await supabase.from('users').select('id, name').in('id', profIds)
      const profMap: Record<string, string> = {}
      for (const pm of profMaterias) {
        const prof = (profs || []).find((p: any) => p.id === pm.profesor_id)
        if (prof) profMap[pm.materia_id] = prof.name
      }
      setProfesores(profMap)
    }

    setLoading(false)
  }

  // Sets útiles
  const aprobadas = new Set(matriculas.filter(m => m.estado === 'aprobada').map(m => m.materia_id))
  const matriculadasActivasIds = new Set(
    matriculas.filter(m => m.estado === 'activa' && m.semestre === semActual).map(m => m.materia_id)
  )

  // Verificar si una materia está bloqueada por prerrequisitos
  function estadoMateria(materiaId: string): { bloqueada: boolean; faltantes: string[] } {
    const reqs = prereqs.filter(p => p.materia_id === materiaId).map(p => p.prerrequisito_id)
    const faltantes = reqs.filter(r => !aprobadas.has(r))
    return { bloqueada: faltantes.length > 0, faltantes }
  }

  function getNombreMateria(id: string) {
    return materias.find(m => m.id === id)?.nombre || id
  }

  function toggleSelected(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function matricularSeleccionadas() {
    if (selected.size === 0) return
    setSaving(true)
    const inserts = Array.from(selected).map(mid => ({
      estudiante_id: user.id,
      materia_id: mid,
      semestre: semActual,
      estado: 'activa',
    }))
    await supabase.from('matriculas').insert(inserts)
    setSelected(new Set())
    setSuccess(`${inserts.length} materia(s) matriculada(s) correctamente.`)
    fetchData()
    setSaving(false)
    setTimeout(() => setSuccess(''), 3000)
  }

  async function desmatricular(materiaId: string) {
    if (!confirm('¿Desmatricular esta materia?')) return
    setSaving(materiaId)
    await supabase.from('matriculas')
      .delete()
      .eq('estudiante_id', user.id)
      .eq('materia_id', materiaId)
      .eq('semestre', semActual)
    fetchData()
    setSaving(null)
  }

  // Materias activas este semestre
  const materiasActivas = materias.filter(m => matriculadasActivasIds.has(m.id))

  // Materias pendientes: no aprobadas, no activas actualmente
  // Incluye reprobadas (para volver a intentar) y materias no vistas aún
  const materiasPendientes = materias.filter(m => {
    if (aprobadas.has(m.id)) return false       // ya aprobó, no mostrar
    if (matriculadasActivasIds.has(m.id)) return false  // ya matriculada activa este semestre
    return true
  })

  const totalCreditos = materiasActivas.reduce((a, m) => a + m.creditos, 0)
  const creditosAprobados = materias
    .filter(m => aprobadas.has(m.id))
    .reduce((a, m) => a + m.creditos, 0)

  // Agrupar pendientes: disponibles y bloqueadas
  const disponibles = materiasPendientes.filter(m => !estadoMateria(m.id).bloqueada)
  const bloqueadas = materiasPendientes.filter(m => estadoMateria(m.id).bloqueada)

  // ¿Fue reprobada antes?
  const reprobadas = new Set(matriculas.filter(m => m.estado === 'reprobada').map(m => m.materia_id))

  if (loading) return <div style={{ padding: '48px', textAlign: 'center', color: '#B0C0DC' }}>Cargando...</div>

  return (
    <div>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        .panel-title { font-size:20px; font-weight:600; color:#0F2560; margin-bottom:4px; }
        .panel-subtitle { font-size:13px; color:#8A9CC0; margin-bottom:28px; }
        .stats-row { display:flex; gap:12px; margin-bottom:28px; }
        .stat-card { background:#fff; border:1.5px solid #E4E8F0; border-radius:10px; padding:14px 20px; flex:1; }
        .stat-val { font-size:22px; font-weight:700; color:#0F2560; }
        .stat-lbl { font-size:11px; color:#8A9CC0; margin-top:2px; }
        .alert-success { background:#E8F8F0; border:1px solid #A8E6C8; color:#1A7A4A; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:20px; }
        .info-box { background:#EEF4FF; border:1.5px solid #C7D9FF; border-radius:10px; padding:12px 16px; margin-bottom:24px; font-size:13px; color:#2B5BBF; display:flex; align-items:center; gap:8px; }
        .section-label { font-size:12px; font-weight:600; color:#8A9CC0; text-transform:uppercase; letter-spacing:.08em; margin-bottom:10px; margin-top:24px; display:flex; align-items:center; gap:8px; }
        .section-count { background:#E4E8F0; color:#8A9CC0; font-size:10px; font-weight:600; padding:1px 7px; border-radius:100px; }
        .materia-card { background:#fff; border:1.5px solid #E4E8F0; border-radius:12px; padding:14px 18px; margin-bottom:8px; display:flex; align-items:center; justify-content:space-between; transition:border-color .15s; }
        .materia-card:hover { border-color:#C5D0E8; }
        .materia-card.activa { border-color:#2B5BBF; }
        .materia-card.bloqueada { opacity:.6; }
        .materia-card.reprobada-badge { border-left:3px solid #E74C3C; }
        .materia-name { font-size:14px; font-weight:600; color:#0F2560; margin-bottom:5px; }
        .materia-meta { display:flex; gap:12px; flex-wrap:wrap; }
        .meta-item { font-size:12px; color:#8A9CC0; display:flex; align-items:center; gap:4px; }
        .tag-activa { background:#EEF4FF; color:#2B5BBF; font-size:10px; font-weight:600; padding:2px 8px; border-radius:100px; }
        .tag-reprobada { background:#FEE8E8; color:#C0392B; font-size:10px; font-weight:600; padding:2px 8px; border-radius:100px; }
        .tag-bloqueada { background:#FEE8E8; color:#C0392B; font-size:11px; padding:4px 10px; border-radius:100px; display:flex; align-items:center; gap:4px; margin-top:5px; width:fit-content; }
        .btn-matricular { padding:7px 16px; background:#2B5BBF; color:#fff; border:none; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:12px; font-weight:500; cursor:pointer; transition:background .2s; white-space:nowrap; }
        .btn-matricular:hover { background:#1A3A8F; }
        .btn-matricular:disabled { opacity:.6; cursor:not-allowed; }
        .btn-desmatricular { padding:7px 16px; background:none; border:1.5px solid #FBBCBC; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:12px; color:#C0392B; cursor:pointer; transition:background .2s; white-space:nowrap; }
        .btn-desmatricular:hover { background:#FEE8E8; }
        .divider { height:1px; background:#F0F4FB; margin:4px 0 8px; }
        .empty-section { padding:24px; text-align:center; color:#B0C0DC; font-size:13px; border:1.5px dashed #D8E4F8; border-radius:10px; margin-bottom:16px; }
        .materia-card.seleccionada { border-color:#2B5BBF; background:#FAFCFF; }
        .btn-matricular-all { display:flex; align-items:center; gap:8px; padding:12px 24px; background:#2B5BBF; color:#fff; border:none; border-radius:10px; font-family:'DM Sans',sans-serif; font-size:14px; font-weight:500; cursor:pointer; transition:background .2s; box-shadow:0 4px 16px rgba(43,91,191,.3); }
        .btn-matricular-all:hover { background:#1A3A8F; }
        .btn-matricular-all:disabled { opacity:.6; cursor:not-allowed; }
      `}</style>

      <div className="panel-title">Mis Materias — Semestre {semActual}</div>
      <div className="panel-subtitle">
        {esPrimerSemestre
          ? 'Tus materias de primer semestre fueron asignadas automáticamente.'
          : 'Elige las materias que deseas matricular este semestre.'}
      </div>

      {success && <div className="alert-success">{success}</div>}

      {/* Stats */}
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-val">{materiasActivas.length}</div>
          <div className="stat-lbl">Matriculadas este semestre</div>
        </div>
        <div className="stat-card">
          <div className="stat-val">{totalCreditos}</div>
          <div className="stat-lbl">Créditos actuales</div>
        </div>
        <div className="stat-card">
          <div className="stat-val">{aprobadas.size}</div>
          <div className="stat-lbl">Materias aprobadas</div>
        </div>
        <div className="stat-card">
          <div className="stat-val">{creditosAprobados}</div>
          <div className="stat-lbl">Créditos acumulados</div>
        </div>
      </div>

      {/* Matriculadas activas */}
      {materiasActivas.length > 0 && (
        <>
          <div className="section-label">
            Matriculadas este semestre
            <span className="section-count">{materiasActivas.length}</span>
          </div>
          {materiasActivas.map(m => (
            <div key={m.id} className="materia-card activa">
              <div>
                <div className="materia-name">{m.nombre}</div>
                <div className="materia-meta">
                  <span className="meta-item">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                    {m.creditos} créditos
                  </span>
                  {profesores[m.id] && (
                    <span className="meta-item">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                      {profesores[m.id]}
                    </span>
                  )}
                  <span className="meta-item">Sem. {m.semestre}</span>
                  <span className="tag-activa">En curso</span>
                  {reprobadas.has(m.id) && <span className="tag-reprobada">Repitiendo</span>}
                </div>
              </div>
              {!esPrimerSemestre && (
                <button className="btn-desmatricular" onClick={() => desmatricular(m.id)} disabled={saving}>
                  Desmatricular
                </button>
              )}
            </div>
          ))}
        </>
      )}

      {/* Materias disponibles para matricular */}
      {!esPrimerSemestre && (
        <>
          <div className="section-label" style={{ marginTop: materiasActivas.length > 0 ? '28px' : '0' }}>
            Disponibles para matricular
            <span className="section-count">{disponibles.length}</span>
          </div>

          {disponibles.length === 0 ? (
            <div className="empty-section">No tienes materias disponibles para matricular</div>
          ) : (
            <>
              {disponibles.map(m => (
                <div
                  key={m.id}
                  className={`materia-card ${reprobadas.has(m.id) ? 'reprobada-badge' : ''} ${selected.has(m.id) ? 'seleccionada' : ''}`}
                  onClick={() => toggleSelected(m.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
                    <div style={{
                      width: '20px', height: '20px', borderRadius: '6px', flexShrink: 0,
                      border: selected.has(m.id) ? '2px solid #2B5BBF' : '2px solid #D8E4F8',
                      background: selected.has(m.id) ? '#2B5BBF' : '#fff',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'all .15s',
                    }}>
                      {selected.has(m.id) && (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 6L9 17l-5-5"/>
                        </svg>
                      )}
                    </div>
                    <div>
                      <div className="materia-name">{m.nombre}</div>
                      <div className="materia-meta">
                        <span className="meta-item">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                          {m.creditos} créditos
                        </span>
                        {profesores[m.id] && (
                          <span className="meta-item">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            {profesores[m.id]}
                          </span>
                        )}
                        <span className="meta-item">Sem. {m.semestre}</span>
                        {reprobadas.has(m.id) && <span className="tag-reprobada">Reprobada anteriormente</span>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Botón matricular todas las seleccionadas */}
              {selected.size > 0 && (
                <div style={{ position: 'sticky', bottom: '20px', marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    className="btn-matricular-all"
                    onClick={matricularSeleccionadas}
                    disabled={saving}
                  >
                    {saving ? 'Matriculando...' : (
                      <>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                        </svg>
                        Matricular
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}

          {/* Bloqueadas */}
          {bloqueadas.length > 0 && (
            <>
              <div className="section-label">
                Bloqueadas por prerrequisitos
                <span className="section-count">{bloqueadas.length}</span>
              </div>
              {bloqueadas.map(m => {
                const { faltantes } = estadoMateria(m.id)
                const faltantesNombres = faltantes.map(getNombreMateria)
                return (
                  <div key={m.id} className="materia-card bloqueada">
                    <div>
                      <div className="materia-name">{m.nombre}</div>
                      <div className="materia-meta">
                        <span className="meta-item">{m.creditos} créditos</span>
                        <span className="meta-item">Sem. {m.semestre}</span>
                      </div>
                      <div className="tag-bloqueada">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                        Falta aprobar: {faltantesNombres.join(', ')}
                      </div>
                    </div>
                  </div>
                )
              })}
            </>
          )}
        </>
      )}
    </div>
  )
}