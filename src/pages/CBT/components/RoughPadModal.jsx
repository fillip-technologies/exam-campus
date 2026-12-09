import { useEffect, useRef, useState } from 'react'
import { Eraser, PenTool, Trash2, Undo2, X } from 'lucide-react'

export default function RoughPadModal({ onClose }) {
  const [mode, setMode] = useState('draw') // draw | text
  const [notes, setNotes] = useState('')
  const [erasing, setErasing] = useState(false)
  const canvasRef = useRef(null)
  const historyRef = useRef([])
  const drawingRef = useRef(false)

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
  }, [])

  const snapshot = () => {
    const c = canvasRef.current
    if (!c) return
    historyRef.current = [...historyRef.current.slice(-15), c.toDataURL()]
  }

  const undo = () => {
    const c = canvasRef.current
    if (!c || historyRef.current.length === 0) return
    const prev = historyRef.current.pop()
    const img = new Image()
    img.onload = () => c.getContext('2d').drawImage(img, 0, 0)
    img.src = prev
  }

  const clearCanvas = () => {
    snapshot()
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
  }

  const point = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: ((e.clientX - rect.left) / rect.width) * canvasRef.current.width, y: ((e.clientY - rect.top) / rect.height) * canvasRef.current.height }
  }

  const startDraw = (e) => {
    snapshot()
    drawingRef.current = true
    const ctx = canvasRef.current.getContext('2d')
    const p = point(e)
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
  }

  const moveDraw = (e) => {
    if (!drawingRef.current) return
    const ctx = canvasRef.current.getContext('2d')
    const p = point(e)
    ctx.lineWidth = erasing ? 18 : 2.5
    ctx.lineCap = 'round'
    ctx.strokeStyle = erasing ? '#ffffff' : '#1e1b4b'
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
  }

  const stopDraw = () => {
    drawingRef.current = false
  }

  return (
    <div className="fixed bottom-4 left-4 z-[95] w-[26rem] max-w-[95vw] rounded-xl border border-slate-300 bg-white shadow-2xl">
      <header className="flex items-center justify-between rounded-t-xl bg-primary-900 px-3 py-2 text-white">
        <div className="flex items-center gap-2 text-xs font-bold">
          <span>Rough Pad</span>
          <button type="button" onClick={() => setMode('draw')} className={`rounded px-2 py-0.5 ${mode === 'draw' ? 'bg-white/20' : ''}`}>
            Draw
          </button>
          <button type="button" onClick={() => setMode('text')} className={`rounded px-2 py-0.5 ${mode === 'text' ? 'bg-white/20' : ''}`}>
            Notes
          </button>
        </div>
        <button type="button" onClick={onClose} aria-label="Close rough pad" className="rounded p-1 hover:bg-white/10">
          <X className="size-4" />
        </button>
      </header>
      <div className="p-3">
        {mode === 'draw' ? (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setErasing(false)} className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold ${!erasing ? 'bg-primary-100 text-primary-900' : 'bg-slate-100'}`}>
                <PenTool className="size-3.5" /> Pen
              </button>
              <button type="button" onClick={() => setErasing(true)} className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold ${erasing ? 'bg-primary-100 text-primary-900' : 'bg-slate-100'}`}>
                <Eraser className="size-3.5" /> Eraser
              </button>
              <button type="button" onClick={undo} className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-xs font-semibold">
                <Undo2 className="size-3.5" /> Undo
              </button>
              <button type="button" onClick={clearCanvas} className="ml-auto inline-flex items-center gap-1 rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
                <Trash2 className="size-3.5" /> Clear
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={480}
              height={280}
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={stopDraw}
              onMouseLeave={stopDraw}
              className="w-full cursor-crosshair rounded border border-slate-200 touch-none"
            />
          </div>
        ) : (
          <textarea rows={9} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Type rough calculations here (not submitted)…" className="w-full rounded border border-slate-200 p-2 text-sm focus:outline-none" />
        )}
      </div>
    </div>
  )
}
