"use client"
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'

interface User { id: string; name: string }
interface Materia { id: string; nombre: string; semestre: number; creditos: number; carrera_id: string }
interface Carrera { id: string; nombre: string }
interface Estudiante { id: string; name: string; cedula: string; semestre_actual: number }
interface Matricula { id: string; estudiante_id: string; materia_id: string; nota: number | null; estado: string; semestre: number }

export default function MateriasProfesorPanel({ user }: { user: User }) {
  const [materias, setMaterias] = useState<Materia[]>([])
  const [carreras, setCarreras] = useState<Carrera[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedMateria, setSelectedMateria] = useState<Materia | null>(null)

  // Estudiantes de la materia seleccionada
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([])
  const [matriculas, setMatriculas] = useState<Matricula[]>([])
  const [loadingEstudiantes, setLoadingEstudiantes] = useState(false)

  // Notas
  const [notaInput, setNotaInput] = useState<Record<string, string>>({})
  const [editingNota, setEditingNota] = useState<string | null>(null)
  const [savingNota, setSavingNota] = useState<string | null>(null)
  const [successNota, setSuccessNota] = useState<string | null>(null)

  // Búsqueda en tabla de estudiantes
  const [searchEst, setSearchEst] = useState('')

  useEffect(() => { fetchMaterias() }, [])

  async function fetchMaterias() {
    setLoading(true)
    const { data: pm } = await supabase
      .from('profesor_materias')
      .select('materia_id')
      .eq('profesor_id', user.id)

    if (!pm || pm.length === 0) { setLoading(false); return }

    const ids = pm.map(x => x.materia_id)
    const [{ data: mats }, { data: cars }] = await Promise.all([
      supabase.from('materias').select('*').in('id', ids).order('semestre'),
      supabase.from('carreras').select('*'),
    ])
    setMaterias(mats || [])
    setCarreras(cars || [])
    setLoading(false)
  }

  async function selectMateria(materia: Materia) {
    setSelectedMateria(materia)
    setSearchEst('')
    setEditingNota(null)
    setNotaInput({})
    setLoadingEstudiantes(true)

    // Estudiantes matriculados en esta materia
    const { data: mtrls } = await supabase
      .from('matriculas')
      .select('*')
      .eq('materia_id', materia.id)
      .eq('estado', 'activa')

    const estIds = (mtrls || []).map(m => m.estudiante_id)

    if (estIds.length === 0) {
      setEstudiantes([])
      setMatriculas([])
      setLoadingEstudiantes(false)
      return
    }

    const { data: ests } = await supabase
      .from('users')
      .select('id, name, cedula, semestre_actual')
      .in('id', estIds)
      .order('name')

    setEstudiantes(ests || [])
    setMatriculas(mtrls || [])

    // Pre-llenar inputs con notas existentes
    const inputs: Record<string, string> = {}
    for (const m of (mtrls || [])) {
      if (m.nota !== null) inputs[m.estudiante_id] = String(m.nota)
    }
    setNotaInput(inputs)
    setLoadingEstudiantes(false)
  }

  function getMatricula(estudianteId: string) {
    return matriculas.find(m => m.estudiante_id === estudianteId && m.materia_id === selectedMateria?.id)
  }

  async function guardarNota(estudianteId: string) {
    const val = notaInput[estudianteId]
    if (!val || !selectedMateria) return

    const nota = parseFloat(val.replace(',', '.'))
    if (isNaN(nota) || nota < 0 || nota > 5) {
      alert('La nota debe estar entre 0.0 y 5.0')
      return
    }

    setSavingNota(estudianteId)
    const matricula = getMatricula(estudianteId)

    if (matricula) {
      await supabase.from('matriculas')
        .update({ nota: nota })
        .eq('estudiante_id', estudianteId)
        .eq('materia_id', selectedMateria.id)
    } else {
      await supabase.from('matriculas').insert({
        estudiante_id: estudianteId,
        materia_id: selectedMateria.id,
        nota: nota,
        estado: 'activa',
        semestre: estudiantes.find(e => e.id === estudianteId)?.semestre_actual || 1,
      })
    }

    setSuccessNota(estudianteId)
    setEditingNota(null)
    setTimeout(() => setSuccessNota(null), 2000)
    await selectMateria(selectedMateria)
    setSavingNota(null)
  }

  async function guardarTodasLasNotas() {
    if (!selectedMateria) return
    const sinNota = estudiantesFiltrados.filter(e => {
      const val = notaInput[e.id]
      return !val || val.trim() === ''
    })
    if (sinNota.length > 0 && !confirm(`${sinNota.length} estudiante(s) sin nota. ¿Guardar solo los que tienen nota?`)) return

    setSavingNota('all')
    for (const est of estudiantesFiltrados) {
      const val = notaInput[est.id]
      if (!val || val.trim() === '') continue
      const nota = parseFloat(val.replace(',', '.'))
      if (isNaN(nota) || nota < 0 || nota > 5) continue

      const matricula = getMatricula(est.id)
      if (matricula) {
        await supabase.from('matriculas').update({ nota }).eq('estudiante_id', est.id).eq('materia_id', selectedMateria.id)
      }
    }

    await selectMateria(selectedMateria)
    setSavingNota(null)
    setSuccessNota('all')
    setTimeout(() => setSuccessNota(null), 3000)
  }

  const estudiantesFiltrados = useMemo(() => {
    if (!searchEst) return estudiantes
    const q = searchEst.toLowerCase()
    return estudiantes.filter(e =>
      e.name.toLowerCase().includes(q) || e.cedula.includes(q)
    )
  }, [estudiantes, searchEst])

  // Stats de la materia seleccionada
  const stats = useMemo(() => {
    const conNota = matriculas.filter(m => m.nota !== null)
    const promedio = conNota.length > 0
      ? conNota.reduce((a, m) => a + (m.nota || 0), 0) / conNota.length
      : null
    const aprobados = conNota.filter(m => (m.nota || 0) >= 3).length
    const reprobados = conNota.filter(m => (m.nota || 0) < 3).length
    return { promedio, aprobados, reprobados, conNota: conNota.length, total: matriculas.length }
  }, [matriculas])

  function getNombreCarrera(id: string) {
    return carreras.find(c => c.id === id)?.nombre || ''
  }

  // Agrupar por semestre
  const materiasPorSemestre = useMemo(() => {
    const grupos: Record<number, Materia[]> = {}
    for (const m of materias) {
      if (!grupos[m.semestre]) grupos[m.semestre] = []
      grupos[m.semestre].push(m)
    }
    return grupos
  }, [materias])

  return (
    <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        .sidebar { width:280px; flex-shrink:0; }
        .sidebar-title { font-size:12px; font-weight:600; color:#8A9CC0; text-transform:uppercase; letter-spacing:.08em; margin-bottom:12px; }
        .sem-group { margin-bottom:16px; }
        .sem-label { font-size:10px; font-weight:600; color:#B0C0DC; text-transform:uppercase; letter-spacing:.1em; padding:0 4px; margin-bottom:6px; }
        .materia-btn {
          width:100%; text-align:left; padding:12px 14px; background:#fff;
          border:1.5px solid #E4E8F0; border-radius:10px; cursor:pointer;
          font-family:'DM Sans',sans-serif; margin-bottom:6px;
          transition:border-color .2s, background .2s;
        }
        .materia-btn:hover { border-color:#C5D0E8; background:#FAFBFF; }
        .materia-btn.active { border-color:#2B5BBF; background:#EEF4FF; }
        .materia-btn-name { font-size:13px; font-weight:500; color:#0F2560; }
        .materia-btn.active .materia-btn-name { color:#2B5BBF; }
        .materia-btn-meta { font-size:11px; color:#B0C0DC; margin-top:3px; }
        .empty-sidebar { padding:32px 16px; text-align:center; color:#B0C0DC; font-size:13px; border:1.5px dashed #D8E4F8; border-radius:12px; }

        .main-panel { flex:1; min-width:0; }
        .empty-main { display:flex; flex-direction:column; align-items:center; justify-content:center; height:320px; color:#B0C0DC; font-size:14px; gap:12px; border:1.5px dashed #D8E4F8; border-radius:14px; background:#fff; }

        .materia-header { background:#fff; border:1.5px solid #E4E8F0; border-radius:14px; padding:20px 24px; margin-bottom:20px; }
        .materia-header-top { display:flex; align-items:flex-start; justify-content:space-between; margin-bottom:16px; }
        .materia-nombre { font-size:18px; font-weight:600; color:#0F2560; }
        .materia-meta-row { display:flex; gap:16px; }
        .meta-chip { display:flex; align-items:center; gap:5px; font-size:12px; color:#8A9CC0; }

        .stats-row { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; }
        .stat-card { background:#F7F8FA; border-radius:10px; padding:12px 16px; }
        .stat-val { font-size:20px; font-weight:700; color:#0F2560; }
        .stat-val.good { color:#1A7A4A; }
        .stat-val.bad { color:#C0392B; }
        .stat-val.neutral { color:#2B5BBF; }
        .stat-lbl { font-size:11px; color:#8A9CC0; margin-top:2px; }

        .table-box { background:#fff; border:1.5px solid #E4E8F0; border-radius:14px; overflow:hidden; }
        .table-toolbar { display:flex; align-items:center; gap:12px; padding:14px 20px; border-bottom:1.5px solid #F0F4FB; }
        .search-wrap { position:relative; flex:1; }
        .search-wrap input { width:100%; padding:8px 12px 8px 34px; border:1.5px solid #E4E8F0; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:13px; color:#0F2560; outline:none; background:#F7F8FA; }
        .search-wrap input:focus { border-color:#2B5BBF; background:#fff; }
        .search-ico { position:absolute; left:10px; top:50%; transform:translateY(-50%); color:#B0C0DC; pointer-events:none; }
        .btn-save-all { display:flex; align-items:center; gap:6px; padding:8px 16px; background:#2B5BBF; color:#fff; border:none; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; cursor:pointer; white-space:nowrap; transition:background .2s; }
        .btn-save-all:hover { background:#1A3A8F; }
        .btn-save-all:disabled { opacity:.6; cursor:not-allowed; }
        .alert-all { background:#E8F8F0; color:#1A7A4A; font-size:12px; padding:6px 12px; border-radius:6px; border:1px solid #A8E6C8; white-space:nowrap; }

        table { width:100%; border-collapse:collapse; }
        th { text-align:left; font-size:11px; font-weight:500; color:#8A9CC0; text-transform:uppercase; letter-spacing:.06em; padding:11px 20px; background:#F7F8FA; border-bottom:1.5px solid #E4E8F0; }
        td { padding:12px 20px; font-size:13px; color:#0F2560; border-bottom:1px solid #F0F4FB; vertical-align:middle; }
        tr:last-child td { border-bottom:none; }
        tr:hover td { background:#FAFBFF; }

        .nota-display { display:flex; align-items:center; gap:8px; }
        .nota-val { font-size:15px; font-weight:700; }
        .nota-val.aprobada { color:#1A7A4A; }
        .nota-val.reprobada { color:#C0392B; }
        .nota-sin { font-size:12px; color:#C5D0E8; font-style:italic; }
        .nota-input { width:70px; padding:7px 10px; border:1.5px solid #2B5BBF; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:14px; font-weight:600; color:#0F2560; outline:none; text-align:center; }
        .nota-input:focus { box-shadow:0 0 0 3px rgba(43,91,191,.1); }
        .td-actions { display:flex; gap:6px; align-items:center; }
        .btn-edit { padding:5px 12px; background:none; border:1.5px solid #D8E4F8; border-radius:6px; color:#2B5BBF; font-size:12px; cursor:pointer; font-family:'DM Sans',sans-serif; transition:background .2s; }
        .btn-edit:hover { background:#EEF4FF; }
        .btn-save { padding:5px 12px; background:#2B5BBF; border:none; border-radius:6px; color:#fff; font-size:12px; cursor:pointer; font-family:'DM Sans',sans-serif; transition:background .2s; }
        .btn-save:hover { background:#1A3A8F; }
        .btn-save:disabled { opacity:.6; cursor:not-allowed; }
        .btn-cancel { padding:5px 10px; background:none; border:1.5px solid #E4E8F0; border-radius:6px; color:#8A9CC0; font-size:12px; cursor:pointer; font-family:'DM Sans',sans-serif; }
        .success-check { color:#2BC48A; font-size:12px; font-weight:500; display:flex; align-items:center; gap:4px; }
        .badge-sem { background:#EEF4FF; color:#2B5BBF; font-size:10px; font-weight:600; padding:2px 7px; border-radius:100px; }
        .empty-table { padding:40px; text-align:center; color:#B0C0DC; font-size:13px; }
      `}</style>

      {/* Sidebar — lista de materias */}
      <div className="sidebar">
        <div className="sidebar-title">Mis materias</div>
        {loading ? (
          <div style={{ color: '#B0C0DC', fontSize: '13px', padding: '16px' }}>Cargando...</div>
        ) : materias.length === 0 ? (
          <div className="empty-sidebar">No tienes materias asignadas aún</div>
        ) : (
          Object.keys(materiasPorSemestre).sort((a, b) => Number(a) - Number(b)).map(sem => (
            <div key={sem} className="sem-group">
              <div className="sem-label">Semestre {sem}</div>
              {materiasPorSemestre[Number(sem)].map(m => (
                <button
                  key={m.id}
                  className={`materia-btn ${selectedMateria?.id === m.id ? 'active' : ''}`}
                  onClick={() => selectMateria(m)}
                >
                  <div className="materia-btn-name">{m.nombre}</div>
                  <div className="materia-btn-meta">{getNombreCarrera(m.carrera_id)} · {m.creditos} créditos</div>
                </button>
              ))}
            </div>
          ))
        )}
      </div>

      {/* Panel principal */}
      <div className="main-panel">
        {!selectedMateria ? (
          <div className="empty-main">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#D8E4F8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>
            </svg>
            <span>Selecciona una materia para ver sus estudiantes</span>
          </div>
        ) : (
          <>
            {/* Header materia */}
            <div className="materia-header">
              <div className="materia-header-top">
                <div>
                  <div className="materia-nombre">{selectedMateria.nombre}</div>
                  <div className="materia-meta-row" style={{ marginTop: '6px' }}>
                    <span className="meta-chip">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/></svg>
                      {getNombreCarrera(selectedMateria.carrera_id)}
                    </span>
                    <span className="meta-chip">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                      {selectedMateria.creditos} créditos
                    </span>
                    <span className="meta-chip">Semestre {selectedMateria.semestre}</span>
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="stats-row">
                <div className="stat-card">
                  <div className="stat-val neutral">{stats.total}</div>
                  <div className="stat-lbl">Estudiantes</div>
                </div>
                <div className="stat-card">
                  <div className="stat-val">{stats.promedio !== null ? stats.promedio.toFixed(2) : '—'}</div>
                  <div className="stat-lbl">Promedio</div>
                </div>
                <div className="stat-card">
                  <div className="stat-val good">{stats.aprobados}</div>
                  <div className="stat-lbl">Aprobados</div>
                </div>
                <div className="stat-card">
                  <div className="stat-val bad">{stats.reprobados}</div>
                  <div className="stat-lbl">Reprobados</div>
                </div>
              </div>
            </div>

            {/* Tabla estudiantes */}
            <div className="table-box">
              <div className="table-toolbar">
                <div className="search-wrap">
                  <svg className="search-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
                  </svg>
                  <input
                    placeholder="Buscar estudiante..."
                    value={searchEst}
                    onChange={e => setSearchEst(e.target.value)}
                  />
                </div>
                {successNota === 'all' ? (
                  <div className="alert-all">✓ Notas guardadas</div>
                ) : (
                  <button className="btn-save-all" onClick={guardarTodasLasNotas} disabled={savingNota === 'all'}>
                    {savingNota === 'all' ? 'Guardando...' : (
                      <>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
                        Guardar todas las notas
                      </>
                    )}
                  </button>
                )}
              </div>

              {loadingEstudiantes ? (
                <div className="empty-table">Cargando estudiantes...</div>
              ) : estudiantesFiltrados.length === 0 ? (
                <div className="empty-table">{estudiantes.length === 0 ? 'No hay estudiantes matriculados en esta materia' : 'Sin resultados'}</div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Cédula</th>
                      <th>Semestre</th>
                      <th>Nota</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {estudiantesFiltrados.map(est => {
                      const matricula = getMatricula(est.id)
                      const isEditing = editingNota === est.id
                      const isSaving = savingNota === est.id
                      const isSuccess = successNota === est.id
                      const nota = matricula?.nota ?? null

                      return (
                        <tr key={est.id}>
                          <td style={{ fontWeight: 500 }}>{est.name}</td>
                          <td style={{ color: '#8A9CC0' }}>{est.cedula}</td>
                          <td><span className="badge-sem">Sem. {est.semestre_actual}</span></td>
                          <td>
                            {isEditing ? (
                              <input
                                className="nota-input"
                                type="number"
                                min="0"
                                max="5"
                                step="0.1"
                                placeholder="0.0"
                                value={notaInput[est.id] || ''}
                                onChange={e => setNotaInput(prev => ({ ...prev, [est.id]: e.target.value }))}
                                autoFocus
                              />
                            ) : (
                              <div className="nota-display">
                                {nota !== null ? (
                                  <span className={`nota-val ${nota >= 3 ? 'aprobada' : 'reprobada'}`}>
                                    {nota.toFixed(1)}
                                  </span>
                                ) : (
                                  <>
                                    <input
                                      className="nota-input"
                                      type="number"
                                      min="0"
                                      max="5"
                                      step="0.1"
                                      placeholder="0.0"
                                      value={notaInput[est.id] || ''}
                                      onChange={e => setNotaInput(prev => ({ ...prev, [est.id]: e.target.value }))}
                                    />
                                  </>
                                )}
                                {isSuccess && (
                                  <span className="success-check">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
                                    Guardada
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td>
                            <div className="td-actions">
                              {isEditing ? (
                                <>
                                  <button className="btn-save" onClick={() => guardarNota(est.id)} disabled={isSaving}>
                                    {isSaving ? '...' : 'Guardar'}
                                  </button>
                                  <button className="btn-cancel" onClick={() => {
                                    setEditingNota(null)
                                    if (nota !== null) setNotaInput(prev => ({ ...prev, [est.id]: String(nota) }))
                                  }}>
                                    Cancelar
                                  </button>
                                </>
                              ) : nota !== null ? (
                                <button className="btn-edit" onClick={() => {
                                  setEditingNota(est.id)
                                  setNotaInput(prev => ({ ...prev, [est.id]: String(nota) }))
                                }}>
                                  Editar nota
                                </button>
                              ) : (
                                <button className="btn-save" onClick={() => guardarNota(est.id)} disabled={isSaving || !notaInput[est.id]}>
                                  {isSaving ? '...' : 'Guardar'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}