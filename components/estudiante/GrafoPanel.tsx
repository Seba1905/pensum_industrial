"use client"
import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '@/lib/supabase'

interface User { id: string; carrera_id: string }
interface Materia { id: string; nombre: string; semestre: number; creditos: number }
interface Matricula { materia_id: string; nota: number | null; estado: string }
interface Prereq { materia_id: string; prerrequisito_id: string }

type EstadoMateria = 'aprobada' | 'reprobada' | 'activa' | 'bloqueada' | 'disponible'

interface Nodo {
  id: string; nombre: string; semestre: number; creditos: number
  estado: EstadoMateria; nota: number | null; x: number; y: number
}

const COLORES: Record<EstadoMateria, { bg: string; border: string; text: string; label: string }> = {
  aprobada:   { bg: '#E8F8F0', border: '#2BC48A', text: '#1A7A4A', label: 'Aprobada' },
  reprobada:  { bg: '#FEE8E8', border: '#E74C3C', text: '#C0392B', label: 'Reprobada' },
  activa:     { bg: '#EEF4FF', border: '#2B5BBF', text: '#2B5BBF', label: 'En curso' },
  disponible: { bg: '#F7F8FA', border: '#8A9CC0', text: '#4A6090', label: 'Disponible' },
  bloqueada:  { bg: '#F7F8FA', border: '#D8E4F8', text: '#B0C0DC', label: 'Bloqueada' },
}

const NODE_W = 150
const NODE_H = 64
const H_GAP = 200
const V_GAP = 90

export default function GrafoPanel({ user }: { user: User }) {
  const [nodos, setNodos] = useState<Nodo[]>([])
  const [aristas, setAristas] = useState<Prereq[]>([])
  const [loading, setLoading] = useState(true)
  const [tooltip, setTooltip] = useState<{ nodo: Nodo; x: number; y: number } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  // Drag state
  const dragging = useRef<{ id: string; startMouseY: number; startNodeY: number } | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)

  useEffect(() => { fetchData() }, [])

  async function fetchData() {
    setLoading(true)
    const [{ data: mats }, { data: mtrls }, { data: prereqs }] = await Promise.all([
      supabase.from('materias').select('*').eq('carrera_id', user.carrera_id).order('semestre'),
      supabase.from('matriculas').select('*').eq('estudiante_id', user.id),
      supabase.from('prerrequisitos').select('*'),
    ])

    const materias: Materia[] = mats || []
    const matriculas: Matricula[] = mtrls || []
    const prereqsData: Prereq[] = prereqs || []

    const aprobadas = new Set(matriculas.filter(m => m.estado === 'aprobada').map(m => m.materia_id))
    const matriculaMap = Object.fromEntries(matriculas.map(m => [m.materia_id, m]))

    const prereqPorMateria: Record<string, string[]> = {}
    for (const p of prereqsData) {
      if (!prereqPorMateria[p.materia_id]) prereqPorMateria[p.materia_id] = []
      prereqPorMateria[p.materia_id].push(p.prerrequisito_id)
    }

    const porSemestre: Record<number, Materia[]> = {}
    for (const m of materias) {
      if (!porSemestre[m.semestre]) porSemestre[m.semestre] = []
      porSemestre[m.semestre].push(m)
    }

    const nodosCalculados: Nodo[] = []
    const maxCount = Math.max(...Object.values(porSemestre).map(m => m.length))
    const totalH = maxCount * V_GAP
    const offsetY = totalH / 2 + 40

    for (const [sem, mats] of Object.entries(porSemestre)) {
      const semNum = Number(sem)
      const count = mats.length
      const startY = -(count * V_GAP) / 2 + offsetY

      mats.forEach((m, i) => {
        const mat = matriculaMap[m.id]
        let estado: EstadoMateria = 'bloqueada'

        if (mat) {
          if (mat.estado === 'aprobada') estado = 'aprobada'
          else if (mat.estado === 'reprobada') estado = 'reprobada'
          else estado = 'activa'
        } else {
          const reqs = prereqPorMateria[m.id] || []
          const cumple = reqs.every(r => aprobadas.has(r))
          estado = cumple ? 'disponible' : 'bloqueada'
        }

        nodosCalculados.push({
          id: m.id, nombre: m.nombre, semestre: semNum,
          creditos: m.creditos, estado,
          nota: mat?.nota ?? null,
          x: (semNum - 1) * H_GAP + 20,
          y: startY + i * V_GAP,
        })
      })
    }

    setNodos(nodosCalculados)
    setAristas(prereqsData.filter(p =>
      materias.some(m => m.id === p.materia_id) &&
      materias.some(m => m.id === p.prerrequisito_id)
    ))
    setLoading(false)
  }

  // ── Drag handlers ──────────────────────────────────────────────
  function getSVGY(e: React.MouseEvent | MouseEvent) {
    const svg = svgRef.current
    if (!svg) return 0
    const rect = svg.getBoundingClientRect()
    return e.clientY - rect.top
  }

  function onMouseDown(e: React.MouseEvent, id: string) {
    e.preventDefault()
    const nodo = nodos.find(n => n.id === id)
    if (!nodo) return
    dragging.current = { id, startMouseY: getSVGY(e), startNodeY: nodo.y }
    setDraggingId(id)
    setTooltip(null)
  }

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!dragging.current) return
    const { id, startMouseY, startNodeY } = dragging.current
    const dy = getSVGY(e) - startMouseY
    const newY = startNodeY + dy

    setNodos(prev => prev.map(n =>
      n.id === id ? { ...n, y: Math.max(30, newY) } : n
    ))
  }, [])

  const onMouseUp = useCallback(() => {
    dragging.current = null
    setDraggingId(null)
  }, [])

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [onMouseMove, onMouseUp])

  // ──────────────────────────────────────────────────────────────

  if (loading) return <div style={{ padding: '48px', textAlign: 'center', color: '#B0C0DC' }}>Cargando grafo...</div>
  if (nodos.length === 0) return <div style={{ padding: '48px', textAlign: 'center', color: '#B0C0DC' }}>No hay materias registradas en tu carrera aún.</div>

  const maxSem = Math.max(...nodos.map(n => n.semestre))
  const maxY = Math.max(...nodos.map(n => n.y)) + NODE_H + 60
  const svgW = maxSem * H_GAP + NODE_W + 40
  const svgH = Math.max(maxY, 300)

  function getCentro(nodo: Nodo) {
    return { cx: nodo.x + NODE_W / 2, cy: nodo.y + NODE_H / 2 }
  }

  return (
    <div>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&display=swap');
        .panel-title { font-size:20px; font-weight:600; color:#0F2560; margin-bottom:4px; }
        .panel-subtitle { font-size:13px; color:#8A9CC0; margin-bottom:24px; }
        .leyenda { display:flex; gap:16px; flex-wrap:wrap; margin-bottom:12px; }
        .leyenda-item { display:flex; align-items:center; gap:6px; font-size:12px; color:#4A6090; }
        .leyenda-dot { width:10px; height:10px; border-radius:50%; border:2px solid; }
        .drag-hint { font-size:11px; color:#B0C0DC; margin-bottom:16px; display:flex; align-items:center; gap:5px; }
        .grafo-container { background:#fff; border:1.5px solid #E4E8F0; border-radius:14px; overflow:auto; padding:20px; user-select:none; }
        .tooltip-box {
          position:fixed; background:#0F2560; color:#fff; border-radius:10px;
          padding:10px 14px; font-size:12px; pointer-events:none; z-index:300;
          box-shadow:0 4px 20px rgba(0,0,0,.2); min-width:140px;
        }
        .tooltip-name { font-weight:600; font-size:13px; margin-bottom:4px; }
        .tooltip-row { display:flex; justify-content:space-between; gap:16px; opacity:.8; }
      `}</style>

      <div className="panel-title">Mi Progreso Académico</div>
      <div className="panel-subtitle">Grafo de prerrequisitos — cada nodo es una materia, las flechas son dependencias</div>

      <div className="leyenda">
        {(Object.entries(COLORES) as [EstadoMateria, typeof COLORES[EstadoMateria]][]).map(([estado, col]) => (
          <div key={estado} className="leyenda-item">
            <div className="leyenda-dot" style={{ background: col.bg, borderColor: col.border }} />
            {col.label}
          </div>
        ))}
      </div>

      <div className="drag-hint">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>
        Mantén clic sobre una materia y arrástrala verticalmente para reorganizar
      </div>

      <div className="grafo-container">
        <svg
          ref={svgRef}
          width={svgW}
          height={svgH}
          style={{ display: 'block', minWidth: svgW, cursor: draggingId ? 'grabbing' : 'default' }}
        >
          <defs>
            <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L0,6 L8,3 z" fill="#C5D0E8" />
            </marker>
            <marker id="arrow-aprobada" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L0,6 L8,3 z" fill="#2BC48A" />
            </marker>
          </defs>

          {/* Etiquetas semestre */}
          {Array.from({ length: maxSem }, (_, i) => i + 1).map(sem => (
            <text
              key={sem}
              x={(sem - 1) * H_GAP + 20 + NODE_W / 2}
              y={18}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="#B0C0DC"
              fontFamily="DM Sans, sans-serif"
              letterSpacing="1"
            >
              SEM {sem}
            </text>
          ))}

          {/* Líneas verticales de columna (guías) */}
          {Array.from({ length: maxSem }, (_, i) => i + 1).map(sem => (
            <line
              key={`guide-${sem}`}
              x1={(sem - 1) * H_GAP + 20 + NODE_W / 2}
              y1={28}
              x2={(sem - 1) * H_GAP + 20 + NODE_W / 2}
              y2={svgH - 10}
              stroke="#F0F4FB"
              strokeWidth="1"
              strokeDasharray="4,4"
            />
          ))}

          {/* Aristas — se redibujan en tiempo real */}
          {aristas.map((a, i) => {
            const from = nodos.find(n => n.id === a.prerrequisito_id)
            const to = nodos.find(n => n.id === a.materia_id)
            if (!from || !to) return null

            const fc = getCentro(from)
            const tc = getCentro(to)
            const isAprobada = from.estado === 'aprobada'

            const dx = tc.cx - fc.cx
            const cx1 = fc.cx + dx * 0.5
            const cx2 = tc.cx - dx * 0.5
            const d = `M ${fc.cx + NODE_W / 2 - 2} ${fc.cy} C ${cx1} ${fc.cy} ${cx2} ${tc.cy} ${tc.cx - NODE_W / 2 + 2} ${tc.cy}`

            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={isAprobada ? '#2BC48A' : '#D8E4F8'}
                strokeWidth={isAprobada ? 2 : 1.5}
                strokeDasharray={isAprobada ? 'none' : '5,3'}
                markerEnd={isAprobada ? 'url(#arrow-aprobada)' : 'url(#arrow)'}
                opacity={0.8}
              />
            )
          })}

          {/* Nodos — no dragging primero, luego dragging encima */}
          {[...nodos.filter(n => n.id !== draggingId), ...nodos.filter(n => n.id === draggingId)].map(nodo => {
            const col = COLORES[nodo.estado]
            const isDragging = nodo.id === draggingId

            return (
              <g
                key={nodo.id}
                style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
                onMouseDown={e => onMouseDown(e, nodo.id)}
                onMouseEnter={e => {
                  if (!dragging.current) setTooltip({ nodo, x: e.clientX + 12, y: e.clientY - 10 })
                }}
                onMouseLeave={() => setTooltip(null)}
              >
                {/* Sombra cuando se arrastra */}
                {isDragging && (
                  <rect
                    x={nodo.x + 4} y={nodo.y + 4}
                    width={NODE_W} height={NODE_H}
                    rx={10}
                    fill="rgba(0,0,0,0.08)"
                  />
                )}
                <rect
                  x={nodo.x} y={nodo.y}
                  width={NODE_W} height={NODE_H}
                  rx={10}
                  fill={col.bg}
                  stroke={isDragging ? col.border : col.border}
                  strokeWidth={isDragging ? 2.5 : nodo.estado === 'activa' ? 2 : 1.5}
                  style={{ filter: isDragging ? 'drop-shadow(0 4px 12px rgba(0,0,0,0.15))' : 'none' }}
                />
                <circle cx={nodo.x + 14} cy={nodo.y + 14} r={4} fill={col.border} />

                <foreignObject x={nodo.x + 8} y={nodo.y + 6} width={NODE_W - 16} height={NODE_H - 12}>
                  <div
                    style={{
                      fontFamily: 'DM Sans, sans-serif',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: col.text,
                      lineHeight: '1.3',
                      overflow: 'hidden',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      paddingTop: '16px',
                      pointerEvents: 'none',
                    } as React.CSSProperties}
                  >
                    {nodo.nombre}
                  </div>
                </foreignObject>

                {nodo.nota !== null && (
                  <text
                    x={nodo.x + NODE_W - 10} y={nodo.y + NODE_H - 10}
                    textAnchor="end" fontSize="11" fontWeight="700"
                    fill={col.border} fontFamily="DM Sans, sans-serif"
                  >
                    {nodo.nota.toFixed(1)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      {tooltip && !draggingId && (
        <div className="tooltip-box" style={{ left: tooltip.x, top: tooltip.y }}>
          <div className="tooltip-name">{tooltip.nodo.nombre}</div>
          <div className="tooltip-row">
            <span>Semestre {tooltip.nodo.semestre}</span>
            <span>{tooltip.nodo.creditos} créditos</span>
          </div>
          <div className="tooltip-row" style={{ marginTop: '4px' }}>
            <span>{COLORES[tooltip.nodo.estado].label}</span>
            {tooltip.nodo.nota !== null && <span>Nota: {tooltip.nodo.nota.toFixed(1)}</span>}
          </div>
        </div>
      )}
    </div>
  )
}