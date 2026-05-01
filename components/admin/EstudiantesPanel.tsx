"use client"
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'

interface Estudiante {
  id: string; name: string; cedula: string; email: string
  carrera_id: string | null; semestre_actual: number
}
interface Carrera { id: string; nombre: string }
interface Materia { id: string; nombre: string; semestre: number; carrera_id: string; creditos: number }
interface Matricula { materia_id: string; nota: number | null; estado: string; semestre: number }

export default function EstudiantesPanel() {
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([])
  const [carreras, setCarreras] = useState<Carrera[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ name: '', cedula: '', email: '', password: '', carrera_id: '' })
  const [search, setSearch] = useState('')
  const [filterCarrera, setFilterCarrera] = useState('')

  // Ver detalle / notas
  const [detailEst, setDetailEst] = useState<Estudiante | null>(null)
  const [matriculas, setMatriculas] = useState<Matricula[]>([])
  const [materias, setMaterias] = useState<Materia[]>([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [advancingSem, setAdvancingSem] = useState(false)

  useEffect(() => { fetchAll() }, [])

  async function fetchAll() {
    setLoading(true)
    const [{ data: ests }, { data: cars }] = await Promise.all([
      supabase.from('users').select('id,name,cedula,email,carrera_id,semestre_actual').eq('role', 'estudiante').order('name'),
      supabase.from('carreras').select('*').order('nombre'),
    ])
    setEstudiantes(ests || [])
    setCarreras(cars || [])
    setLoading(false)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const { data: newEst, error: err } = await supabase
      .from('users')
      .insert({ ...form, role: 'estudiante', semestre_actual: 1 })
      .select().single()

    if (err || !newEst) {
      setError(err?.message.includes('unique') ? 'La cédula o correo ya existe.' : err?.message || 'Error')
      setSaving(false)
      return
    }

    // Matricular automáticamente en todas las materias de semestre 1
    if (form.carrera_id) {
      const { data: mats } = await supabase
        .from('materias')
        .select('id')
        .eq('carrera_id', form.carrera_id)
        .eq('semestre', 1)

      if (mats && mats.length > 0) {
        await supabase.from('matriculas').insert(
          mats.map(m => ({ estudiante_id: newEst.id, materia_id: m.id, semestre: 1, estado: 'activa' }))
        )
      }
    }

    setSuccess('Estudiante registrado y matriculado en semestre 1.')
    setForm({ name: '', cedula: '', email: '', password: '', carrera_id: '' })
    setShowForm(false)
    fetchAll()
    setTimeout(() => setSuccess(''), 4000)
    setSaving(false)
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este estudiante?')) return
    await supabase.from('users').delete().eq('id', id)
    fetchAll()
  }

  async function openDetail(est: Estudiante) {
    setDetailEst(est)
    setLoadingDetail(true)
    const [{ data: mats }, { data: mtrls }] = await Promise.all([
      supabase.from('materias').select('*').eq('carrera_id', est.carrera_id || ''),
      supabase.from('matriculas').select('*').eq('estudiante_id', est.id),
    ])
    setMaterias(mats || [])
    setMatriculas(mtrls || [])
    setLoadingDetail(false)
  }

  async function handleAdvanceSemester() {
    if (!detailEst) return
    setAdvancingSem(true)

    const semActual = detailEst.semestre_actual
    const matriculasActuales = matriculas.filter(m => m.semestre === semActual)

    // Verificar que todas tienen nota
    const sinNota = matriculasActuales.filter(m => m.nota === null)
    if (sinNota.length > 0) {
      alert(`Faltan notas en ${sinNota.length} materia(s). El profesor debe publicarlas primero.`)
      setAdvancingSem(false)
      return
    }

    // Calcular promedio
    const promedio = matriculasActuales.reduce((acc, m) => acc + (m.nota || 0), 0) / matriculasActuales.length
    if (promedio < 3.0) {
      alert(`Promedio insuficiente: ${promedio.toFixed(2)}. Se requiere mínimo 3.0 para avanzar.`)
      setAdvancingSem(false)
      return
    }

    const nuevoSemestre = semActual + 1

    // Marcar aprobadas/reprobadas — el estudiante elige sus materias desde su panel
    for (const m of matriculasActuales) {
      await supabase.from('matriculas').update({
        estado: (m.nota || 0) >= 3.0 ? 'aprobada' : 'reprobada'
      }).eq('estudiante_id', detailEst.id).eq('materia_id', m.materia_id).eq('semestre', semActual)
    }

    // Solo actualizar el semestre — NO matricular nada automáticamente
    await supabase.from('users').update({ semestre_actual: nuevoSemestre }).eq('id', detailEst.id)

    setSuccess(`${detailEst.name} avanzó al semestre ${nuevoSemestre}. Promedio: ${promedio.toFixed(2)}`)
    fetchAll()
    setDetailEst(null)
    setAdvancingSem(false)
    setTimeout(() => setSuccess(''), 4000)
  }

  const estudiantesFiltrados = useMemo(() => {
    return estudiantes.filter(e => {
      const matchSearch = search === '' ||
        e.name.toLowerCase().includes(search.toLowerCase()) ||
        e.cedula.includes(search)
      const matchCarrera = filterCarrera === '' || e.carrera_id === filterCarrera
      return matchSearch && matchCarrera
    })
  }, [estudiantes, search, filterCarrera])

  function getNombreCarrera(id: string | null) {
    if (!id) return 'Sin carrera'
    return carreras.find(c => c.id === id)?.nombre || 'Sin carrera'
  }

  // Agrupado por semestre para el detalle
  const matriculasPorSemestre = useMemo(() => {
    const grupos: Record<number, { matricula: Matricula; materia: Materia | undefined }[]> = {}
    for (const m of matriculas) {
      const mat = materias.find(x => x.id === m.materia_id)
      if (!grupos[m.semestre]) grupos[m.semestre] = []
      grupos[m.semestre].push({ matricula: m, materia: mat })
    }
    return grupos
  }, [matriculas, materias])

  return (
    <div>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        .panel-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:24px; }
        .panel-title { font-size:20px; font-weight:600; color:#0F2560; }
        .panel-subtitle { font-size:13px; color:#8A9CC0; margin-top:2px; }
        .btn-primary { display:flex; align-items:center; gap:6px; padding:9px 18px; background:#2B5BBF; color:#fff; border:none; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; cursor:pointer; transition:background .2s; }
        .btn-primary:hover { background:#1A3A8F; }
        .btn-primary:disabled { opacity:.6; cursor:not-allowed; }
        .form-box { background:#fff; border:1.5px solid #E4E8F0; border-radius:12px; padding:24px; margin-bottom:24px; }
        .form-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
        .form-field { display:flex; flex-direction:column; gap:6px; }
        .form-field label { font-size:11px; font-weight:500; color:#4A6090; text-transform:uppercase; letter-spacing:.06em; }
        .form-field input, .form-field select { padding:10px 12px; border:1.5px solid #E4E8F0; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:14px; color:#0F2560; outline:none; transition:border .2s; background:#fff; }
        .form-field input:focus, .form-field select:focus { border-color:#2B5BBF; }
        .form-actions { display:flex; gap:10px; margin-top:20px; }
        .btn-secondary { padding:9px 18px; background:none; border:1.5px solid #E4E8F0; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:13px; color:#4A6090; cursor:pointer; }
        .btn-secondary:hover { border-color:#B0C0DC; }
        .search-bar { display:flex; gap:10px; margin-bottom:16px; align-items:center; }
        .search-input-wrap { position:relative; flex:1; }
        .search-input-wrap input { width:100%; padding:9px 12px 9px 36px; border:1.5px solid #E4E8F0; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:13px; color:#0F2560; outline:none; background:#fff; }
        .search-input-wrap input:focus { border-color:#2B5BBF; }
        .search-icon { position:absolute; left:11px; top:50%; transform:translateY(-50%); color:#B0C0DC; pointer-events:none; }
        .filter-select { padding:9px 12px; border:1.5px solid #E4E8F0; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:13px; color:#4A6090; outline:none; background:#fff; cursor:pointer; min-width:180px; }
        .table-box { background:#fff; border:1.5px solid #E4E8F0; border-radius:12px; overflow:hidden; }
        .table-box table { width:100%; border-collapse:collapse; }
        .table-box th { text-align:left; font-size:11px; font-weight:500; color:#8A9CC0; text-transform:uppercase; letter-spacing:.06em; padding:12px 20px; background:#F7F8FA; border-bottom:1.5px solid #E4E8F0; }
        .table-box td { padding:12px 20px; font-size:14px; color:#0F2560; border-bottom:1px solid #F0F4FB; vertical-align:middle; }
        .table-box tr:last-child td { border-bottom:none; }
        .table-box tr:hover td { background:#FAFBFF; }
        .td-actions { display:flex; gap:6px; justify-content:flex-end; }
        .btn-detail { padding:5px 12px; background:none; border:1.5px solid #D8E4F8; border-radius:6px; color:#2B5BBF; font-size:12px; cursor:pointer; font-family:'DM Sans',sans-serif; transition:background .2s; }
        .btn-detail:hover { background:#EEF4FF; }
        .btn-delete { padding:5px 12px; background:none; border:1.5px solid #FBBCBC; border-radius:6px; color:#C0392B; font-size:12px; cursor:pointer; font-family:'DM Sans',sans-serif; transition:background .2s; }
        .btn-delete:hover { background:#FEE8E8; }
        .badge-sem { background:#EEF4FF; color:#2B5BBF; font-size:11px; font-weight:600; padding:2px 8px; border-radius:100px; }
        .badge-count { background:#EEF4FF; color:#2B5BBF; font-size:11px; font-weight:600; padding:2px 8px; border-radius:100px; margin-left:8px; }
        .alert-success { background:#E8F8F0; border:1px solid #A8E6C8; color:#1A7A4A; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:16px; }
        .alert-error { background:#FEE8E8; border:1px solid #FBBCBC; color:#C0392B; font-size:13px; padding:10px 14px; border-radius:8px; margin-bottom:16px; }
        .empty-state { padding:48px; text-align:center; color:#B0C0DC; font-size:14px; }
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.35); z-index:200; display:flex; align-items:center; justify-content:center; }
        .modal-lg { background:#fff; border-radius:14px; padding:28px; width:680px; max-width:95vw; max-height:88vh; display:flex; flex-direction:column; }
        .modal-header { display:flex; align-items:flex-start; justify-content:space-between; margin-bottom:20px; }
        .modal-title { font-size:17px; font-weight:600; color:#0F2560; }
        .modal-subtitle { font-size:13px; color:#8A9CC0; margin-top:3px; }
        .modal-close { background:none; border:none; cursor:pointer; color:#8A9CC0; padding:2px; }
        .modal-close:hover { color:#0F2560; }
        .modal-body { overflow-y:auto; flex:1; }
        .sem-block { margin-bottom:20px; }
        .sem-header { display:flex; align-items:center; gap:10px; margin-bottom:10px; }
        .sem-title { font-size:12px; font-weight:600; color:#8A9CC0; text-transform:uppercase; letter-spacing:.08em; }
        .sem-badge { font-size:11px; color:#8A9CC0; }
        .nota-row { display:flex; align-items:center; justify-content:space-between; padding:10px 14px; background:#F7F8FA; border-radius:8px; margin-bottom:6px; }
        .nota-name { font-size:13px; font-weight:500; color:#0F2560; }
        .nota-meta { font-size:11px; color:#8A9CC0; margin-top:2px; }
        .nota-badge { font-size:13px; font-weight:600; padding:3px 10px; border-radius:6px; }
        .nota-aprobada { background:#E8F8F0; color:#1A7A4A; }
        .nota-reprobada { background:#FEE8E8; color:#C0392B; }
        .nota-activa { background:#EEF4FF; color:#2B5BBF; }
        .nota-sin { background:#F7F8FA; color:#B0C0DC; }
        .advance-box { background:#FFFBEB; border:1.5px solid #FDE68A; border-radius:10px; padding:16px 20px; display:flex; align-items:center; justify-content:space-between; margin-bottom:20px; }
        .advance-text { font-size:13px; color:#92400E; font-weight:500; }
        .advance-sub { font-size:12px; color:#B45309; margin-top:2px; }
        .btn-advance { padding:8px 18px; background:#F59E0B; color:#fff; border:none; border-radius:8px; font-family:'DM Sans',sans-serif; font-size:13px; font-weight:500; cursor:pointer; transition:background .2s; white-space:nowrap; }
        .btn-advance:hover { background:#D97706; }
        .btn-advance:disabled { opacity:.6; cursor:not-allowed; }
        .promedio-box { display:flex; gap:16px; margin-bottom:20px; }
        .stat-card { flex:1; background:#F7F8FA; border-radius:10px; padding:14px 16px; }
        .stat-value { font-size:22px; font-weight:700; color:#0F2560; }
        .stat-label { font-size:11px; color:#8A9CC0; margin-top:2px; }
      `}</style>

      <div className="panel-header">
        <div>
          <div className="panel-title">Estudiantes <span className="badge-count">{estudiantes.length}</span></div>
          <div className="panel-subtitle">Gestiona estudiantes, carreras y avance semestral</div>
        </div>
        <button className="btn-primary" onClick={() => { setShowForm(!showForm); setError('') }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          Nuevo estudiante
        </button>
      </div>

      {success && <div className="alert-success">{success}</div>}

      {showForm && (
        <div className="form-box">
          <form onSubmit={handleCreate}>
            {error && <div className="alert-error">{error}</div>}
            <div className="form-grid">
              <div className="form-field">
                <label>Nombre completo</label>
                <input required placeholder="Ej: Juan Pérez" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Cédula</label>
                <input required placeholder="Ej: 1062955748" value={form.cedula} onChange={e => setForm({ ...form, cedula: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Correo</label>
                <input required type="email" placeholder="correo@universidad.edu" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Contraseña</label>
                <input required type="password" placeholder="Contraseña inicial" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <label>Carrera</label>
                <select required value={form.carrera_id} onChange={e => setForm({ ...form, carrera_id: e.target.value })}>
                  <option value="">Seleccionar carrera</option>
                  {carreras.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
            </div>
            <div className="form-actions">
              <button className="btn-primary" type="submit" disabled={saving}>
                {saving ? 'Registrando...' : 'Registrar estudiante'}
              </button>
              <button className="btn-secondary" type="button" onClick={() => { setShowForm(false); setError('') }}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      <div className="search-bar">
        <div className="search-input-wrap">
          <svg className="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input placeholder="Buscar por nombre o cédula..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="filter-select" value={filterCarrera} onChange={e => setFilterCarrera(e.target.value)}>
          <option value="">Todas las carreras</option>
          {carreras.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        {(search || filterCarrera) && (
          <button className="btn-secondary" style={{ padding: '7px 12px', fontSize: '12px' }} onClick={() => { setSearch(''); setFilterCarrera('') }}>Limpiar</button>
        )}
      </div>

      <div className="table-box">
        {loading ? (
          <div className="empty-state">Cargando...</div>
        ) : estudiantesFiltrados.length === 0 ? (
          <div className="empty-state">{estudiantes.length === 0 ? 'No hay estudiantes registrados aún' : 'Sin resultados'}</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Cédula</th>
                <th>Carrera</th>
                <th>Semestre</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {estudiantesFiltrados.map(e => (
                <tr key={e.id}>
                  <td style={{ fontWeight: 500 }}>{e.name}</td>
                  <td style={{ color: '#8A9CC0' }}>{e.cedula}</td>
                  <td style={{ color: '#8A9CC0' }}>{getNombreCarrera(e.carrera_id)}</td>
                  <td><span className="badge-sem">Sem. {e.semestre_actual}</span></td>
                  <td>
                    <div className="td-actions">
                      <button className="btn-detail" onClick={() => openDetail(e)}>Ver detalle</button>
                      <button className="btn-delete" onClick={() => handleDelete(e.id)}>Eliminar</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal detalle estudiante */}
      {detailEst && (
        <div className="modal-overlay" onClick={() => setDetailEst(null)}>
          <div className="modal-lg" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-title">{detailEst.name}</div>
                <div className="modal-subtitle">{getNombreCarrera(detailEst.carrera_id)} · Semestre actual: {detailEst.semestre_actual}</div>
              </div>
              <button className="modal-close" onClick={() => setDetailEst(null)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>

            {loadingDetail ? (
              <div style={{ textAlign: 'center', color: '#B0C0DC', padding: '40px' }}>Cargando...</div>
            ) : (
              <>
                {/* Stats */}
                {matriculas.length > 0 && (() => {
                  const conNota = matriculas.filter(m => m.nota !== null)
                  const aprobadas = matriculas.filter(m => m.estado === 'aprobada').length
                  const promedio = conNota.length > 0
                    ? (conNota.reduce((a, m) => a + (m.nota || 0), 0) / conNota.length).toFixed(2)
                    : '—'
                  return (
                    <div className="promedio-box">
                      <div className="stat-card">
                        <div className="stat-value">{promedio}</div>
                        <div className="stat-label">Promedio general</div>
                      </div>
                      <div className="stat-card">
                        <div className="stat-value">{aprobadas}</div>
                        <div className="stat-label">Materias aprobadas</div>
                      </div>
                      <div className="stat-card">
                        <div className="stat-value">{matriculas.length}</div>
                        <div className="stat-label">Total matriculadas</div>
                      </div>
                    </div>
                  )
                })()}

                {/* Botón avanzar semestre */}
                {(() => {
                  const semActual = detailEst.semestre_actual
                  const mActuales = matriculas.filter(m => m.semestre === semActual)
                  const todasConNota = mActuales.length > 0 && mActuales.every(m => m.nota !== null)
                  const promSem = todasConNota
                    ? mActuales.reduce((a, m) => a + (m.nota || 0), 0) / mActuales.length
                    : 0

                  if (!todasConNota) return null
                  return (
                    <div className="advance-box">
                      <div>
                        <div className="advance-text">Semestre {semActual} completado — Promedio: {promSem.toFixed(2)}</div>
                        <div className="advance-sub">
                          {promSem >= 3.0 ? 'El estudiante puede avanzar al siguiente semestre.' : 'Promedio insuficiente para avanzar (mínimo 3.0).'}
                        </div>
                      </div>
                      {promSem >= 3.0 && (
                        <button className="btn-advance" onClick={handleAdvanceSemester} disabled={advancingSem}>
                          {advancingSem ? 'Procesando...' : `Pasar a semestre ${semActual + 1}`}
                        </button>
                      )}
                    </div>
                  )
                })()}

                {/* Historial por semestre */}
                <div className="modal-body">
                  {Object.keys(matriculasPorSemestre).sort((a, b) => Number(b) - Number(a)).map(sem => (
                    <div key={sem} className="sem-block">
                      <div className="sem-header">
                        <span className="sem-title">Semestre {sem}</span>
                        <span className="sem-badge">
                          {matriculasPorSemestre[Number(sem)].filter(x => x.matricula.estado === 'aprobada').length} aprobadas /&nbsp;
                          {matriculasPorSemestre[Number(sem)].length} total
                        </span>
                      </div>
                      {matriculasPorSemestre[Number(sem)].map(({ matricula, materia }) => (
                        <div key={matricula.materia_id + sem} className="nota-row">
                          <div>
                            <div className="nota-name">{materia?.nombre || 'Materia'}</div>
                            <div className="nota-meta">{materia?.creditos} créditos</div>
                          </div>
                          {matricula.nota !== null ? (
                            <span className={`nota-badge ${matricula.nota >= 3.0 ? 'nota-aprobada' : 'nota-reprobada'}`}>
                              {matricula.nota.toFixed(1)}
                            </span>
                          ) : (
                            <span className="nota-badge nota-sin">Sin nota</span>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                  {matriculas.length === 0 && (
                    <div style={{ textAlign: 'center', color: '#B0C0DC', padding: '32px', fontSize: '13px' }}>Sin matrículas registradas</div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}