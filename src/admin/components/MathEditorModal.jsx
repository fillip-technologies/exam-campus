import { useEffect, useRef, useState } from 'react'
import LatexRenderer from '@/components/cbt/LatexRenderer'
import { Button, Modal, inputCls } from '../ui'

const TEMPLATES = [
  ['a/b', '\\frac{a}{b}'],
  ['√x', '\\sqrt{x}'],
  ['∛x', '\\sqrt[3]{x}'],
  ['xⁿ', 'x^{n}'],
  ['xᵢ', 'x_{i}'],
  ['≤ / ≥ / ≠', '\\le \\ge \\ne'],
  ['∑', '\\sum_{i=1}^{n} x_i'],
  ['∫', '\\int_{a}^{b} f(x)\\,dx'],
  ['d/dx', '\\frac{d}{dx}\\left(x^n\\right)'],
  ['sin θ', '\\sin\\theta + \\cos\\theta'],
  ['logₐ(x)', '\\log_{a}(x)'],
  ['Matrix', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'],
  ['Det |A|', '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}'],
  ['Chem →', '2H_2 + O_2 \\rightarrow 2H_2O'],
  ['∠ / △', '\\triangle ABC, \\angle A = 90^\\circ'],
]

/**
 * Visual Mathematical Question Editor using MathLive (<math-field>) + quick formula palette + live KaTeX preview.
 * Falls back cleanly to direct LaTeX editing if custom element is still initializing.
 */
export default function MathEditorModal({ initialValue = '', initialDisplay = false, onInsert, onClose }) {
  const [latex, setLatex] = useState(initialValue)
  const [display, setDisplay] = useState(initialDisplay)
  const [mathReady, setMathReady] = useState(false)
  const fieldRef = useRef(null)

  useEffect(() => {
    let active = true
    import('mathlive')
      .then(() => {
        if (active) setMathReady(true)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const el = fieldRef.current
    if (!el || !mathReady) return
    if (el.value !== latex) el.value = latex
    const handler = (e) => setLatex(e.target.value)
    el.addEventListener('input', handler)
    return () => el.removeEventListener('input', handler)
  }, [mathReady, latex])

  const appendTemplate = (snippet) => {
    const next = latex ? `${latex} ${snippet}` : snippet
    setLatex(next)
    if (fieldRef.current && mathReady) fieldRef.current.value = next
  }

  return (
    <Modal
      title="Visual Math Equation Editor"
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!latex.trim()}
            onClick={() => {
              onInsert({ type: 'latex', value: latex.trim(), display })
              onClose()
            }}
          >
            Insert Equation
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Quick Math & Science Templates</p>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATES.map(([label, snippet]) => (
              <button
                key={label}
                type="button"
                onClick={() => appendTemplate(snippet)}
                className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary-400 hover:bg-primary-50"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {mathReady && (
          <div>
            <p className="mb-1 text-xs font-semibold text-ink">Visual Equation Input</p>
            <math-field ref={fieldRef} class="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-lg" />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink">LaTeX Expression</label>
          <textarea rows={3} value={latex} onChange={(e) => setLatex(e.target.value)} placeholder="e.g. \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}" className={`${inputCls} font-mono text-xs`} />
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={display} onChange={(e) => setDisplay(e.target.checked)} className="size-4 accent-primary-600" />
          Display block mode (centered full-width equation)
        </label>

        <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">Live KaTeX Preview</p>
          {latex.trim() ? <LatexRenderer value={latex} display={display} className="text-lg text-ink" /> : <p className="text-sm text-slate-400">Type or pick a template above…</p>}
        </div>
      </div>
    </Modal>
  )
}
