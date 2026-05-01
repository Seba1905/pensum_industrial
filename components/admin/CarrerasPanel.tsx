"use client"
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

interface Carrera {
  id: string
  nombre: string
  semestres: number
}

export default function CarrerasPanel() {
  const [carreras, setCarreras] = useState<Carrera[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ nombre: '', semestres: '' })

  useEffect(() => { fetchCarreras() }, [])

  async function fetchCarreras() {
    setLoading(true)
    const { data } = await supabase.from('carreras').select('*').order('nombre')
    setCarreras(data || [])
    setLoading(false)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const { error: err } = await supabase.from('carreras').insert({
      nombre: form.nombre,
      semestres: parseInt(form.semestres),
    })
    if (err) {
      setError(err.message)
    } else {
      setSuccess('Carrera creada correctamente.')
      setForm({ nombre: '', semestres: '' })
      setShowForm(false)
      fetchCarreras()
      setTimeout(() => setSuccess(''), 3000)
    }
    setSaving(false)
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta carrera? También se eliminarán sus materias.')) return
    await supabase.from('carreras').delete().eq('id', id)
    fetchCarreras()
  }

  return (
    <div>
      <style>{`
        .panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
        .panel-title { font-size: 20px; font-weight: 600; color: #0F2560; }
        .panel-subtitle { font-size: 13px; color: #8A9CC0; margin-top: 2px; }
        .btn-primary { display: flex; align-items: center; gap: 6px; padding: 9px 18px; background: #2B5BBF; color: #fff; border: none; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; font-weight: 500; cursor: pointer; transition: background .2s; }
        .btn-primary:hover { background: #1A3A8F; }
        .form-box { background: #fff; border: 1.5px solid #E4E8F0; border-radius: 12px; padding: 24px; margin-bottom: 24px; }
        .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .form-field { display: flex; flex-direction: column; gap: 6px; }
        .form-field label { font-size: 11px; font-weight: 500; color: #4A6090; text-transform: uppercase; letter-spacing: .06em; }
        .form-field input { padding: 10px 12px; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 14px; color: #0F2560; outline: none; transition: border .2s; }
        .form-field input:focus { border-color: #2B5BBF; }
        .form-actions { display: flex; gap: 10px; margin-top: 20px; }
        .btn-secondary { padding: 9px 18px; background: none; border: 1.5px solid #E4E8F0; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #4A6090; cursor: pointer; }
        .btn-secondary:hover { border-color: #B0C0DC; }
        .cards-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
        .carrera-card { background: #fff; border: 1.5px solid #E4E8F0; border-radius: 12px; padding: 20px 24px; display: flex; align-items: center; justify-content: space-between; }
        .carrera-name { font-size: 15px; font-weight: 600; color: #0F2560; margin-bottom: 4px; }
        .carrera-meta { font-size: 12px; color: #8A9CC0; }
        .btn-delete { padding: 5px 12px; background: none; border: 1.5px solid #FBBCBC; border-radius: 6px; color: #C0392B; font-size: 12px; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background .2s; }
        .btn-delete:hover { background: #FEE8E8; }
        .alert-success { background: #E8F8F0; border: 1px solid #A8E6C8; color: #1A7A4A; font-size: 13px; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
        .alert-error { background: #FEE8E8; border: 1px solid #FBBCBC; color: #C0392B; font-size: 13px; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
        .empty-state { padding: 48px; text-align: center; color: #B0C0DC; font-size: 14px; border: 1.5px dashed #D8E4F8; border-radius: 12px; }
        .badge-count { background: #EEF4FF; color: #2B5BBF; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 100px; margin-left: 8px; }
      `}</style>

      <div className="panel-header">
        <div>
          <div className="panel-title">
            Carreras
            <span className="badge-count">{carreras.length}</span>
          </div>
          <div className="panel-subtitle">Carreras universitarias y sus semestres</div>
        </div>
        <button className="btn-primary" onClick={() => { setShowForm(!showForm); setError('') }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          Nueva carrera
        </button>
      </div>

      {success && <div className="alert-success">{success}</div>}

      {showForm && (
        <div className="form-box">
          <form onSubmit={handleCreate}>
            {error && <div className="alert-error">{error}</div>}
            <div className="form-grid">
              <div className="form-field">
                <label>Nombre de la carrera</label>
                <input required placeholder="Ej: Ingeniería de Sistemas" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Número de semestres</label>
                <input required type="number" min="1" max="12" placeholder="Ej: 10" value={form.semestres} onChange={e => setForm({ ...form, semestres: e.target.value })} />
              </div>
            </div>
            <div className="form-actions">
              <button className="btn-primary" type="submit" disabled={saving}>
                {saving ? 'Guardando...' : 'Crear carrera'}
              </button>
              <button className="btn-secondary" type="button" onClick={() => { setShowForm(false); setError('') }}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="empty-state">Cargando...</div>
      ) : carreras.length === 0 ? (
        <div className="empty-state">No hay carreras registradas aún</div>
      ) : (
        <div className="cards-grid">
          {carreras.map(c => (
            <div key={c.id} className="carrera-card">
              <div>
                <div className="carrera-name">{c.nombre}</div>
                <div className="carrera-meta">{c.semestres} semestres</div>
              </div>
              <button className="btn-delete" onClick={() => handleDelete(c.id)}>Eliminar</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}