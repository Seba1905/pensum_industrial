"use client"
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'

interface Profesor { id: string; name: string; cedula: string; email: string }
interface Materia { id: string; nombre: string; semestre: number; carrera_id: string }
interface Carrera { id: string; nombre: string }

export default function ProfesoresPanel() {
  const [profesores, setProfesores] = useState<Profesor[]>([])
  const [materias, setMaterias] = useState<Materia[]>([])
  const [carreras, setCarreras] = useState<Carrera[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ name: '', cedula: '', email: '', password: '' })

  // Búsqueda y filtro
  const [search, setSearch] = useState('')
  const [filterCarrera, setFilterCarrera] = useState('')

  // Editar info
  const [editingProfesor, setEditingProfesor] = useState<Profesor | null>(null)
  const [editForm, setEditForm] = useState({ name: '', cedula: '', email: '' })
  const [savingEdit, setSavingEdit] = useState(false)

  // Asignar materias
  const [assigningProfesor, setAssigningProfesor] = useState<Profesor | null>(null)
  const [assignedMaterias, setAssignedMaterias] = useState<string[]>([])
  const [savingAssign, setSavingAssign] = useState(false)
  const [filterCarreraModal, setFilterCarreraModal] = useState('')

  // Materias por profesor para mostrar en tabla
  const [materiasPorProfesor, setMateriasPorProfesor] = useState<Record<string, string[]>>({})

  useEffect(() => {
    fetchAll()
  }, [])

  async function fetchAll() {
    setLoading(true)
    const [{ data: profs }, { data: mats }, { data: cars }, { data: asignaciones }] = await Promise.all([
      supabase.from('users').select('id, name, cedula, email').eq('role', 'profesor').order('name'),
      supabase.from('materias').select('id, nombre, semestre, carrera_id').order('nombre'),
      supabase.from('carreras').select('id, nombre').order('nombre'),
      supabase.from('profesor_materias').select('profesor_id, materia_id'),
    ])
    setProfesores(profs || [])
    setMaterias(mats || [])
    setCarreras(cars || [])

    // Agrupar materias por profesor
    const mpp: Record<string, string[]> = {}
    for (const a of (asignaciones || [])) {
      if (!mpp[a.profesor_id]) mpp[a.profesor_id] = []
      mpp[a.profesor_id].push(a.materia_id)
    }
    setMateriasPorProfesor(mpp)
    setLoading(false)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const { error: err } = await supabase.from('users').insert({ ...form, role: 'profesor' })
    if (err) {
      setError(err.message.includes('unique') ? 'La cédula o correo ya existe.' : err.message)
    } else {
      setSuccess('Profesor creado correctamente.')
      setForm({ name: '', cedula: '', email: '', password: '' })
      setShowForm(false)
      fetchAll()
      setTimeout(() => setSuccess(''), 3000)
    }
    setSaving(false)
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este profesor?')) return
    await supabase.from('users').delete().eq('id', id)
    fetchAll()
  }

  // Editar info
  function openEdit(p: Profesor) {
    setEditingProfesor(p)
    setEditForm({ name: p.name, cedula: p.cedula, email: p.email })
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingProfesor) return
    setSavingEdit(true)
    const { error: err } = await supabase.from('users').update({
      name: editForm.name,
      cedula: editForm.cedula,
      email: editForm.email,
    }).eq('id', editingProfesor.id)
    if (!err) {
      setSuccess('Profesor actualizado.')
      fetchAll()
      setEditingProfesor(null)
      setTimeout(() => setSuccess(''), 3000)
    }
    setSavingEdit(false)
  }

  // Asignar materias
  async function openAssign(p: Profesor) {
    setAssigningProfesor(p)
    setFilterCarreraModal('')
    const current = materiasPorProfesor[p.id] || []
    setAssignedMaterias(current)
  }

  function toggleMateria(id: string) {
    setAssignedMaterias(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  async function saveAssign() {
    if (!assigningProfesor) return
    setSavingAssign(true)
    await supabase.from('profesor_materias').delete().eq('profesor_id', assigningProfesor.id)
    if (assignedMaterias.length > 0) {
      await supabase.from('profesor_materias').insert(
        assignedMaterias.map(mid => ({ profesor_id: assigningProfesor.id, materia_id: mid }))
      )
    }
    setSuccess('Materias asignadas correctamente.')
    fetchAll()
    setAssigningProfesor(null)
    setSavingAssign(false)
    setTimeout(() => setSuccess(''), 3000)
  }

  // Filtrado
  const profesoresFiltrados = useMemo(() => {
    return profesores.filter(p => {
      const matchSearch = search === '' ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.cedula.includes(search) ||
        p.email.toLowerCase().includes(search.toLowerCase())

      const matchCarrera = filterCarrera === '' ||
        (materiasPorProfesor[p.id] || []).some(mid => {
          const mat = materias.find(m => m.id === mid)
          return mat?.carrera_id === filterCarrera
        })

      return matchSearch && matchCarrera
    })
  }, [profesores, search, filterCarrera, materiasPorProfesor, materias])

  const materiasModal = useMemo(() => {
    if (!filterCarreraModal) return materias
    return materias.filter(m => m.carrera_id === filterCarreraModal)
  }, [materias, filterCarreraModal])

  function getNombreMateria(id: string) {
    return materias.find(m => m.id === id)?.nombre || ''
  }

  return (
    <div>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        .panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
        .panel-title { font-size: 20px; font-weight: 600; color: #0F2560; }
        .panel-subtitle { font-size: 13px; color: #8A9CC0; margin-top: 2px; }
        .btn-primary { display: flex; align-items: center; gap: 6px; padding: 9px 18px; background: #2B5BBF; color: #fff; border: none; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; font-weight: 500; cursor: pointer; transition: background .2s; }
        .btn-primary:hover { background: #1A3A8F; }
        .btn-primary:disabled { opacity: .6; cursor: not-allowed; }
        .form-box { background: #fff; border: 1.5px solid #E4E8F0; border-radius: 12px; padding: 24px; margin-bottom: 24px; }
        .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .form-field { display: flex; flex-direction: column; gap: 6px; }
        .form-field label { font-size: 11px; font-weight: 500; color: #4A6090; text-transform: uppercase; letter-spacing: .06em; }
        .form-field input, .form-field select { padding: 10px 12px; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 14px; color: #0F2560; outline: none; transition: border .2s; background: #fff; }
        .form-field input:focus, .form-field select:focus { border-color: #2B5BBF; }
        .form-actions { display: flex; gap: 10px; margin-top: 20px; }
        .btn-secondary { padding: 9px 18px; background: none; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #4A6090; cursor: pointer; }
        .btn-secondary:hover { border-color: #B0C0DC; }

        /* Barra de búsqueda y filtros */
        .search-bar { display: flex; gap: 10px; margin-bottom: 16px; align-items: center; }
        .search-input-wrap { position: relative; flex: 1; }
        .search-input-wrap input { width: 100%; padding: 9px 12px 9px 36px; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #0F2560; outline: none; transition: border .2s; background: #fff; }
        .search-input-wrap input:focus { border-color: #2B5BBF; }
        .search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: #B0C0DC; pointer-events: none; }
        .filter-select { padding: 9px 12px; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #4A6090; outline: none; background: #fff; cursor: pointer; min-width: 180px; }
        .filter-select:focus { border-color: #2B5BBF; }
        .results-count { font-size: 12px; color: #B0C0DC; white-space: nowrap; }

        /* Tabla */
        .table-box { background: #fff; border: 1.5px solid #E4E8F0; border-radius: 12px; overflow: hidden; }
        .table-box table { width: 100%; border-collapse: collapse; }
        .table-box th { text-align: left; font-size: 11px; font-weight: 500; color: #8A9CC0; text-transform: uppercase; letter-spacing: .06em; padding: 12px 20px; background: #F7F8FA; border-bottom: 1.5px solid #E4E8F0; }
        .table-box td { padding: 12px 20px; font-size: 14px; color: #0F2560; border-bottom: 1px solid #F0F4FB; vertical-align: middle; }
        .table-box tr:last-child td { border-bottom: none; }
        .table-box tr:hover td { background: #FAFBFF; }
        .materias-chips { display: flex; flex-wrap: wrap; gap: 4px; }
        .materia-chip-sm { background: #EEF4FF; color: #2B5BBF; font-size: 11px; padding: 2px 8px; border-radius: 100px; white-space: nowrap; }
        .no-materias { font-size: 12px; color: #C5D0E8; font-style: italic; }
        .td-actions { display: flex; gap: 6px; justify-content: flex-end; }
        .btn-edit { padding: 5px 12px; background: none; border: 1.5px solid #B8E0C8; border-radius: 6px; color: #1A7A4A; font-size: 12px; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background .2s; }
        .btn-edit:hover { background: #E8F8F0; }
        .btn-assign { padding: 5px 12px; background: none; border: 1.5px solid #D8E4F8; border-radius: 6px; color: #2B5BBF; font-size: 12px; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background .2s; }
        .btn-assign:hover { background: #EEF4FF; }
        .btn-delete { padding: 5px 12px; background: none; border: 1.5px solid #FBBCBC; border-radius: 6px; color: #C0392B; font-size: 12px; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background .2s; }
        .btn-delete:hover { background: #FEE8E8; }

        .alert-success { background: #E8F8F0; border: 1px solid #A8E6C8; color: #1A7A4A; font-size: 13px; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
        .alert-error { background: #FEE8E8; border: 1px solid #FBBCBC; color: #C0392B; font-size: 13px; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
        .empty-state { padding: 48px; text-align: center; color: #B0C0DC; font-size: 14px; }
        .badge-count { background: #EEF4FF; color: #2B5BBF; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 100px; margin-left: 8px; }

        /* Modal */
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 200; display: flex; align-items: center; justify-content: center; }
        .modal { background: #fff; border-radius: 14px; padding: 28px; width: 500px; max-width: 90vw; max-height: 85vh; display: flex; flex-direction: column; }
        .modal-title { font-size: 16px; font-weight: 600; color: #0F2560; margin-bottom: 4px; }
        .modal-subtitle { font-size: 13px; color: #8A9CC0; margin-bottom: 20px; }
        .modal-body { overflow-y: auto; flex: 1; }
        .carrera-filter-modal { margin-bottom: 14px; }
        .materia-option { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 8px; cursor: pointer; transition: background .15s; margin-bottom: 4px; }
        .materia-option:hover { background: #F7F8FA; }
        .materia-option input[type="checkbox"] { accent-color: #2B5BBF; width: 15px; height: 15px; cursor: pointer; }
        .materia-option-name { font-size: 13px; color: #0F2560; font-weight: 500; }
        .materia-option-meta { font-size: 11px; color: #8A9CC0; margin-top: 1px; }
        .modal-footer { display: flex; gap: 10px; margin-top: 20px; padding-top: 16px; border-top: 1px solid #F0F4FB; }
        .selected-count { font-size: 12px; color: #8A9CC0; margin-left: auto; align-self: center; }
      `}</style>

      <div className="panel-header">
        <div>
          <div className="panel-title">
            Profesores
            <span className="badge-count">{profesores.length}</span>
          </div>
          <div className="panel-subtitle">Gestiona los profesores y sus materias asignadas</div>
        </div>
        <button className="btn-primary" onClick={() => { setShowForm(!showForm); setError('') }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          Nuevo profesor
        </button>
      </div>

      {success && <div className="alert-success">{success}</div>}

      {/* Formulario crear */}
      {showForm && (
        <div className="form-box">
          <form onSubmit={handleCreate}>
            {error && <div className="alert-error">{error}</div>}
            <div className="form-grid">
              <div className="form-field">
                <label>Nombre completo</label>
                <input required placeholder="Ej: María López" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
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
            </div>
            <div className="form-actions">
              <button className="btn-primary" type="submit" disabled={saving}>
                {saving ? 'Guardando...' : 'Crear profesor'}
              </button>
              <button className="btn-secondary" type="button" onClick={() => { setShowForm(false); setError('') }}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      {/* Búsqueda y filtros */}
      <div className="search-bar">
        <div className="search-input-wrap">
          <svg className="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input
            placeholder="Buscar por nombre, cédula o correo..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="filter-select" value={filterCarrera} onChange={e => setFilterCarrera(e.target.value)}>
          <option value="">Todas las carreras</option>
          {carreras.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        {(search || filterCarrera) && (
          <span className="results-count">{profesoresFiltrados.length} resultado{profesoresFiltrados.length !== 1 ? 's' : ''}</span>
        )}
        {(search || filterCarrera) && (
          <button className="btn-secondary" style={{ padding: '7px 12px', fontSize: '12px' }} onClick={() => { setSearch(''); setFilterCarrera('') }}>
            Limpiar
          </button>
        )}
      </div>

      {/* Tabla */}
      <div className="table-box">
        {loading ? (
          <div className="empty-state">Cargando...</div>
        ) : profesoresFiltrados.length === 0 ? (
          <div className="empty-state">{profesores.length === 0 ? 'No hay profesores registrados aún' : 'No se encontraron resultados'}</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Cédula</th>
                <th>Correo</th>
                <th>Materias asignadas</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {profesoresFiltrados.map(p => {
                const ids = materiasPorProfesor[p.id] || []
                return (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 500 }}>{p.name}</td>
                    <td style={{ color: '#8A9CC0' }}>{p.cedula}</td>
                    <td style={{ color: '#8A9CC0' }}>{p.email}</td>
                    <td>
                      {ids.length === 0 ? (
                        <span className="no-materias">Sin asignar</span>
                      ) : (
                        <div className="materias-chips">
                          {ids.slice(0, 2).map(mid => (
                            <span key={mid} className="materia-chip-sm">{getNombreMateria(mid)}</span>
                          ))}
                          {ids.length > 2 && (
                            <span className="materia-chip-sm">+{ids.length - 2} más</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="td-actions">
                        <button className="btn-edit" onClick={() => openEdit(p)}>Editar</button>
                        <button className="btn-assign" onClick={() => openAssign(p)}>Materias</button>
                        <button className="btn-delete" onClick={() => handleDelete(p.id)}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal editar info */}
      {editingProfesor && (
        <div className="modal-overlay" onClick={() => setEditingProfesor(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title">Editar profesor</div>
            <div className="modal-subtitle">Modificando: {editingProfesor.name}</div>
            <form onSubmit={saveEdit}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="form-field">
                  <label>Nombre completo</label>
                  <input required value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Cédula</label>
                  <input required value={editForm.cedula} onChange={e => setEditForm({ ...editForm, cedula: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Correo</label>
                  <input required type="email" value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn-primary" type="submit" disabled={savingEdit}>
                  {savingEdit ? 'Guardando...' : 'Guardar cambios'}
                </button>
                <button className="btn-secondary" type="button" onClick={() => setEditingProfesor(null)}>Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal asignar materias */}
      {assigningProfesor && (
        <div className="modal-overlay" onClick={() => setAssigningProfesor(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title">Materias de {assigningProfesor.name}</div>
            <div className="modal-subtitle">Selecciona las materias que dicta este profesor</div>

            <div className="carrera-filter-modal">
              <select className="filter-select" style={{ width: '100%' }} value={filterCarreraModal} onChange={e => setFilterCarreraModal(e.target.value)}>
                <option value="">Todas las carreras</option>
                {carreras.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>

            <div className="modal-body">
              {materiasModal.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#B0C0DC', fontSize: '13px', padding: '24px' }}>No hay materias en esta carrera</div>
              ) : (
                materiasModal.map(m => {
                  const carrera = carreras.find(c => c.id === m.carrera_id)
                  return (
                    <label key={m.id} className="materia-option">
                      <input
                        type="checkbox"
                        checked={assignedMaterias.includes(m.id)}
                        onChange={() => toggleMateria(m.id)}
                      />
                      <div>
                        <div className="materia-option-name">{m.nombre}</div>
                        <div className="materia-option-meta">Sem. {m.semestre} · {carrera?.nombre}</div>
                      </div>
                    </label>
                  )
                })
              )}
            </div>

            <div className="modal-footer">
              <button className="btn-primary" onClick={saveAssign} disabled={savingAssign}>
                {savingAssign ? 'Guardando...' : 'Guardar asignación'}
              </button>
              <button className="btn-secondary" onClick={() => setAssigningProfesor(null)}>Cancelar</button>
              <span className="selected-count">{assignedMaterias.length} seleccionada{assignedMaterias.length !== 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}