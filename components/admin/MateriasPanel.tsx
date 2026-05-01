"use client"
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

interface Carrera { id: string; nombre: string; semestres: number }
interface Materia { id: string; nombre: string; creditos: number; semestre: number; carrera_id: string }
interface Prerrequisito { prerrequisito_id: string }

export default function MateriasPanel() {
  const [carreras, setCarreras] = useState<Carrera[]>([])
  const [materias, setMaterias] = useState<Materia[]>([])
  const [selectedCarrera, setSelectedCarrera] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ nombre: '', creditos: '', semestre: '' })
  const [selectedPrereqs, setSelectedPrereqs] = useState<string[]>([])

  // Para editar prerrequisitos de una materia existente
  const [editingMateria, setEditingMateria] = useState<Materia | null>(null)
  const [editPrereqs, setEditPrereqs] = useState<string[]>([])
  const [savingPrereqs, setSavingPrereqs] = useState(false)

  // Para editar info de una materia
  const [editingInfo, setEditingInfo] = useState<Materia | null>(null)
  const [editForm, setEditForm] = useState({ nombre: '', creditos: '', semestre: '' })
  const [savingInfo, setSavingInfo] = useState(false)

  useEffect(() => { fetchCarreras() }, [])
  useEffect(() => { if (selectedCarrera) fetchMaterias(selectedCarrera) }, [selectedCarrera])

  async function fetchCarreras() {
    const { data } = await supabase.from('carreras').select('*').order('nombre')
    setCarreras(data || [])
    if (data && data.length > 0) setSelectedCarrera(data[0].id)
  }

  async function fetchMaterias(carreraId: string) {
    setLoading(true)
    const { data } = await supabase
      .from('materias')
      .select('*')
      .eq('carrera_id', carreraId)
      .order('semestre')
    setMaterias(data || [])
    setLoading(false)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const { data: newMateria, error: err } = await supabase
      .from('materias')
      .insert({
        nombre: form.nombre,
        creditos: parseInt(form.creditos),
        semestre: parseInt(form.semestre),
        carrera_id: selectedCarrera,
      })
      .select()
      .single()

    if (err || !newMateria) {
      setError(err?.message || 'Error al crear la materia.')
      setSaving(false)
      return
    }

    // Insertar prerrequisitos si hay
    if (selectedPrereqs.length > 0) {
      await supabase.from('prerrequisitos').insert(
        selectedPrereqs.map(pid => ({ materia_id: newMateria.id, prerrequisito_id: pid }))
      )
    }

    setSuccess('Materia creada correctamente.')
    setForm({ nombre: '', creditos: '', semestre: '' })
    setSelectedPrereqs([])
    setShowForm(false)
    fetchMaterias(selectedCarrera)
    setTimeout(() => setSuccess(''), 3000)
    setSaving(false)
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta materia?')) return
    await supabase.from('materias').delete().eq('id', id)
    fetchMaterias(selectedCarrera)
  }

  async function openEditPrereqs(materia: Materia) {
    setEditingMateria(materia)
    const { data } = await supabase
      .from('prerrequisitos')
      .select('prerrequisito_id')
      .eq('materia_id', materia.id)
    setEditPrereqs((data || []).map((p: Prerrequisito) => p.prerrequisito_id))
  }

  async function saveEditPrereqs() {
    if (!editingMateria) return
    setSavingPrereqs(true)
    await supabase.from('prerrequisitos').delete().eq('materia_id', editingMateria.id)
    if (editPrereqs.length > 0) {
      await supabase.from('prerrequisitos').insert(
        editPrereqs.map(pid => ({ materia_id: editingMateria.id, prerrequisito_id: pid }))
      )
    }
    setEditingMateria(null)
    setEditPrereqs([])
    setSavingPrereqs(false)
    setSuccess('Prerrequisitos actualizados.')
    setTimeout(() => setSuccess(''), 3000)
  }

  function openEditInfo(materia: Materia) {
    setEditingInfo(materia)
    setEditForm({ nombre: materia.nombre, creditos: String(materia.creditos), semestre: String(materia.semestre) })
  }

  async function saveEditInfo(e: React.FormEvent) {
    e.preventDefault()
    if (!editingInfo) return
    setSavingInfo(true)
    const { error: err } = await supabase.from('materias').update({
      nombre: editForm.nombre,
      creditos: parseInt(editForm.creditos),
      semestre: parseInt(editForm.semestre),
    }).eq('id', editingInfo.id)
    if (!err) {
      setSuccess('Materia actualizada correctamente.')
      fetchMaterias(selectedCarrera)
      setEditingInfo(null)
      setTimeout(() => setSuccess(''), 3000)
    }
    setSavingInfo(false)
  }

  function togglePrereq(id: string, list: string[], setList: (l: string[]) => void) {
    setList(list.includes(id) ? list.filter(x => x !== id) : [...list, id])
  }

  const [openSemesters, setOpenSemesters] = useState<number[]>([])

  function toggleSemester(sem: number) {
    setOpenSemesters(prev => prev.includes(sem) ? prev.filter(s => s !== sem) : [...prev, sem])
  }

  const carreraActual = carreras.find(c => c.id === selectedCarrera)
  const materiasBySmestre = materias.reduce((acc, m) => {
    if (!acc[m.semestre]) acc[m.semestre] = []
    acc[m.semestre].push(m)
    return acc
  }, {} as Record<number, Materia[]>)

  return (
    <div>
      <style>{`
        .panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
        .panel-title { font-size: 20px; font-weight: 600; color: #0F2560; }
        .panel-subtitle { font-size: 13px; color: #8A9CC0; margin-top: 2px; }
        .btn-primary { display: flex; align-items: center; gap: 6px; padding: 9px 18px; background: #2B5BBF; color: #fff; border: none; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; font-weight: 500; cursor: pointer; transition: background .2s; }
        .btn-primary:hover { background: #1A3A8F; }
        .btn-primary:disabled { opacity: .6; cursor: not-allowed; }
        .carrera-tabs { display: flex; gap: 8px; margin-bottom: 24px; flex-wrap: wrap; }
        .carrera-tab { padding: 7px 16px; border-radius: 8px; border: 1.5px solid #E4E8F0; background: #fff; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #4A6090; cursor: pointer; transition: all .2s; }
        .carrera-tab.active { background: #2B5BBF; color: #fff; border-color: #2B5BBF; }
        .carrera-tab:hover:not(.active) { border-color: #B0C0DC; }
        .form-box { background: #fff; border: 1.5px solid #E4E8F0; border-radius: 12px; padding: 24px; margin-bottom: 24px; }
        .form-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }
        .form-field { display: flex; flex-direction: column; gap: 6px; }
        .form-field label { font-size: 11px; font-weight: 500; color: #4A6090; text-transform: uppercase; letter-spacing: .06em; }
        .form-field input, .form-field select { padding: 10px 12px; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 14px; color: #0F2560; outline: none; transition: border .2s; background: #fff; }
        .form-field input:focus, .form-field select:focus { border-color: #2B5BBF; }
        .prereq-section { margin-top: 16px; }
        .prereq-label { font-size: 11px; font-weight: 500; color: #4A6090; text-transform: uppercase; letter-spacing: .06em; margin-bottom: 10px; }
        .prereq-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .prereq-chip { padding: 5px 12px; border-radius: 100px; border: 1.5px solid #E4E8F0; font-size: 12px; color: #4A6090; cursor: pointer; transition: all .2s; background: #fff; font-family: 'DM Sans', sans-serif; }
        .prereq-chip.selected { background: #EEF4FF; border-color: #2B5BBF; color: #2B5BBF; font-weight: 500; }
        .prereq-empty { font-size: 13px; color: #B0C0DC; }
        .form-actions { display: flex; gap: 10px; margin-top: 20px; }
        .btn-secondary { padding: 9px 18px; background: none; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #4A6090; cursor: pointer; }
        .btn-secondary:hover { border-color: #B0C0DC; }
        .semester-group { margin-bottom: 24px; }
        .semester-label { font-size: 11px; font-weight: 600; color: #8A9CC0; text-transform: uppercase; letter-spacing: .08em; margin-bottom: 10px; }
        .materia-row { background: #fff; border: 1.5px solid #E4E8F0; border-radius: 10px; padding: 14px 20px; display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
        .materia-name { font-size: 14px; font-weight: 500; color: #0F2560; }
        .materia-meta { font-size: 12px; color: #8A9CC0; margin-top: 2px; }
        .materia-actions { display: flex; gap: 8px; }
        .btn-edit-info { padding: 5px 12px; background: none; border: 1.5px solid #B8E0C8; border-radius: 6px; color: #1A7A4A; font-size: 12px; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background .2s; }
        .btn-edit-info:hover { background: #E8F8F0; }
        .btn-edit { padding: 5px 12px; background: none; border: 1.5px solid #D8E4F8; border-radius: 6px; color: #2B5BBF; font-size: 12px; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background .2s; }
        .btn-edit:hover { background: #EEF4FF; }
        .btn-delete { padding: 5px 12px; background: none; border: 1.5px solid #FBBCBC; border-radius: 6px; color: #C0392B; font-size: 12px; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background .2s; }
        .btn-delete:hover { background: #FEE8E8; }
        .alert-success { background: #E8F8F0; border: 1px solid #A8E6C8; color: #1A7A4A; font-size: 13px; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
        .alert-error { background: #FEE8E8; border: 1px solid #FBBCBC; color: #C0392B; font-size: 13px; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
        .empty-state { padding: 48px; text-align: center; color: #B0C0DC; font-size: 14px; border: 1.5px dashed #D8E4F8; border-radius: 12px; }
        .badge-count { background: #EEF4FF; color: #2B5BBF; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 100px; margin-left: 8px; }
        .accordion-header {
          display: flex; align-items: center; justify-content: space-between;
          padding: 14px 20px; background: #fff; border: 1.5px solid #E4E8F0;
          border-radius: 10px; cursor: pointer; margin-bottom: 8px;
          transition: background .15s, border-color .15s; user-select: none;
        }
        .accordion-header:hover { background: #F7F8FA; border-color: #C5D0E8; }
        .accordion-header.open { border-color: #2B5BBF; background: #EEF4FF; border-radius: 10px 10px 0 0; margin-bottom: 0; }
        .accordion-title { font-size: 13px; font-weight: 600; color: #0F2560; text-transform: uppercase; letter-spacing: .06em; }
        .accordion-meta { font-size: 12px; color: #8A9CC0; }
        .accordion-chevron { color: #8A9CC0; transition: transform .2s; }
        .accordion-chevron.open { transform: rotate(180deg); color: #2B5BBF; }
        .accordion-body { border: 1.5px solid #2B5BBF; border-top: none; border-radius: 0 0 10px 10px; overflow: hidden; margin-bottom: 8px; padding: 8px; }
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 200; display: flex; align-items: center; justify-content: center; }
        .modal { background: #fff; border-radius: 14px; padding: 28px; width: 460px; max-width: 90vw; }
        .modal-title { font-size: 16px; font-weight: 600; color: #0F2560; margin-bottom: 4px; }
        .modal-subtitle { font-size: 13px; color: #8A9CC0; margin-bottom: 20px; }
      `}</style>

      <div className="panel-header">
        <div>
          <div className="panel-title">
            Materias
            <span className="badge-count">{materias.length}</span>
          </div>
          <div className="panel-subtitle">Materias, créditos, semestres y prerrequisitos</div>
        </div>
        {selectedCarrera && (
          <button className="btn-primary" onClick={() => { setShowForm(!showForm); setError('') }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
            Nueva materia
          </button>
        )}
      </div>

      {/* Tabs de carreras */}
      {carreras.length === 0 ? (
        <div className="empty-state">Primero crea una carrera en la sección Académico → Carreras</div>
      ) : (
        <>
          <div className="carrera-tabs">
            {carreras.map(c => (
              <button
                key={c.id}
                className={`carrera-tab ${selectedCarrera === c.id ? 'active' : ''}`}
                onClick={() => { setSelectedCarrera(c.id); setShowForm(false) }}
              >
                {c.nombre}
              </button>
            ))}
          </div>

          {success && <div className="alert-success">{success}</div>}

          {/* Formulario nueva materia */}
          {showForm && (
            <div className="form-box">
              <form onSubmit={handleCreate}>
                {error && <div className="alert-error">{error}</div>}
                <div className="form-grid">
                  <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Nombre de la materia</label>
                    <input required placeholder="Ej: Cálculo Diferencial" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Créditos</label>
                    <input required type="number" min="1" max="10" placeholder="Ej: 4" value={form.creditos} onChange={e => setForm({ ...form, creditos: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Semestre</label>
                    <select required value={form.semestre} onChange={e => setForm({ ...form, semestre: e.target.value })}>
                      <option value="">Seleccionar</option>
                      {Array.from({ length: carreraActual?.semestres || 10 }, (_, i) => i + 1).map(s => (
                        <option key={s} value={s}>Semestre {s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Prerrequisitos */}
                <div className="prereq-section">
                  <div className="prereq-label">Prerrequisitos (opcional)</div>
                  {materias.length === 0 ? (
                    <div className="prereq-empty">No hay otras materias aún en esta carrera</div>
                  ) : (
                    <div className="prereq-chips">
                      {materias.map(m => (
                        <button
                          key={m.id}
                          type="button"
                          className={`prereq-chip ${selectedPrereqs.includes(m.id) ? 'selected' : ''}`}
                          onClick={() => togglePrereq(m.id, selectedPrereqs, setSelectedPrereqs)}
                        >
                          {m.nombre}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-actions">
                  <button className="btn-primary" type="submit" disabled={saving}>
                    {saving ? 'Guardando...' : 'Crear materia'}
                  </button>
                  <button className="btn-secondary" type="button" onClick={() => { setShowForm(false); setError(''); setSelectedPrereqs([]) }}>
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Lista de materias agrupadas por semestre */}
          {loading ? (
            <div className="empty-state">Cargando...</div>
          ) : materias.length === 0 ? (
            <div className="empty-state">No hay materias en esta carrera aún</div>
          ) : (
            <>{Object.keys(materiasBySmestre).sort((a, b) => Number(a) - Number(b)).map(sem => {
              const isOpen = openSemesters.includes(Number(sem))
              const mats = materiasBySmestre[Number(sem)]
              return (
                <div key={sem} className="semester-group">
                  <div
                    className={`accordion-header ${isOpen ? 'open' : ''}`}
                    onClick={() => toggleSemester(Number(sem))}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div className="accordion-title">Semestre {sem}</div>
                      <div className="accordion-meta">{mats.length} {mats.length === 1 ? 'materia' : 'materias'}</div>
                    </div>
                    <svg className={`accordion-chevron ${isOpen ? 'open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M6 9l6 6 6-6"/>
                    </svg>
                  </div>
                  {isOpen && (
                    <div className="accordion-body">
                      {mats.map(m => (
                        <div key={m.id} className="materia-row">
                          <div>
                            <div className="materia-name">{m.nombre}</div>
                            <div className="materia-meta">{m.creditos} créditos</div>
                          </div>
                          <div className="materia-actions">
                            <button className="btn-edit-info" onClick={() => openEditInfo(m)}>Editar</button>
                            <button className="btn-edit" onClick={() => openEditPrereqs(m)}>Prerrequisitos</button>
                            <button className="btn-delete" onClick={() => handleDelete(m.id)}>Eliminar</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}</>
          )}
        </>
      )}

      {/* Modal editar info de materia */}
      {editingInfo && (
        <div className="modal-overlay" onClick={() => setEditingInfo(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title">Editar materia</div>
            <div className="modal-subtitle">Modifica los datos de {editingInfo.nombre}</div>
            <form onSubmit={saveEditInfo}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="form-field">
                  <label>Nombre</label>
                  <input required value={editForm.nombre} onChange={e => setEditForm({ ...editForm, nombre: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-field">
                    <label>Créditos</label>
                    <input required type="number" min="1" max="10" value={editForm.creditos} onChange={e => setEditForm({ ...editForm, creditos: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Semestre</label>
                    <select required value={editForm.semestre} onChange={e => setEditForm({ ...editForm, semestre: e.target.value })}>
                      {Array.from({ length: carreras.find(c => c.id === selectedCarrera)?.semestres || 10 }, (_, i) => i + 1).map(s => (
                        <option key={s} value={s}>Semestre {s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="form-actions" style={{ marginTop: '20px' }}>
                <button className="btn-primary" type="submit" disabled={savingInfo}>
                  {savingInfo ? 'Guardando...' : 'Guardar cambios'}
                </button>
                <button className="btn-secondary" type="button" onClick={() => setEditingInfo(null)}>Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal editar prerrequisitos */}
      {editingMateria && (
        <div className="modal-overlay" onClick={() => setEditingMateria(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title">Prerrequisitos de {editingMateria.nombre}</div>
            <div className="modal-subtitle">Selecciona las materias que deben aprobarse antes</div>
            <div className="prereq-chips">
              {materias
                .filter(m => m.id !== editingMateria.id)
                .map(m => (
                  <button
                    key={m.id}
                    type="button"
                    className={`prereq-chip ${editPrereqs.includes(m.id) ? 'selected' : ''}`}
                    onClick={() => togglePrereq(m.id, editPrereqs, setEditPrereqs)}
                  >
                    {m.nombre}
                  </button>
                ))}
            </div>
            {materias.filter(m => m.id !== editingMateria.id).length === 0 && (
              <div className="prereq-empty">No hay otras materias en esta carrera</div>
            )}
            <div className="form-actions" style={{ marginTop: '20px' }}>
              <button className="btn-primary" onClick={saveEditPrereqs} disabled={savingPrereqs}>
                {savingPrereqs ? 'Guardando...' : 'Guardar cambios'}
              </button>
              <button className="btn-secondary" onClick={() => setEditingMateria(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}