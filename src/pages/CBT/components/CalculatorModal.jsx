import { useState } from 'react'
import { X } from 'lucide-react'

/** Safe arithmetic/scientific evaluator (recursive descent, zero eval). */
function safeEvaluate(expr) {
  const tokens = expr.replace(/\s+/g, '').match(/(\d+\.?\d*|\.\d+|[()+\-*/^]|sin|cos|tan|sqrt|log|ln|pi|e)/g)
  if (!tokens) return NaN
  let pos = 0
  const peek = () => tokens[pos]
  const consume = () => tokens[pos++]

  function parsePrimary() {
    const t = peek()
    if (t === '(') {
      consume()
      const v = parseAddSub()
      if (peek() === ')') consume()
      return v
    }
    if (t === '-') {
      consume()
      return -parsePrimary()
    }
    if (t === 'pi') { consume(); return Math.PI }
    if (t === 'e') { consume(); return Math.E }
    if (['sin', 'cos', 'tan', 'sqrt', 'log', 'ln'].includes(t)) {
      consume()
      if (peek() === '(') consume()
      const arg = parseAddSub()
      if (peek() === ')') consume()
      if (t === 'sin') return Math.sin(arg)
      if (t === 'cos') return Math.cos(arg)
      if (t === 'tan') return Math.tan(arg)
      if (t === 'sqrt') return Math.sqrt(arg)
      if (t === 'log') return Math.log10(arg)
      return Math.log(arg)
    }
    consume()
    return Number(t)
  }

  function parsePow() {
    let left = parsePrimary()
    while (peek() === '^') {
      consume()
      left = Math.pow(left, parsePow())
    }
    return left
  }

  function parseMulDiv() {
    let left = parsePow()
    while (peek() === '*' || peek() === '/') {
      const op = consume()
      const right = parsePow()
      left = op === '*' ? left * right : left / right
    }
    return left
  }

  function parseAddSub() {
    let left = parseMulDiv()
    while (peek() === '+' || peek() === '-') {
      const op = consume()
      const right = parseMulDiv()
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  const res = parseAddSub()
  return Number.isFinite(res) ? Math.round(res * 1e10) / 1e10 : NaN
}

const KEYS = [
  'sin(', 'cos(', 'tan(', 'sqrt(',
  'log(', 'ln(', '(', ')',
  '7', '8', '9', '/',
  '4', '5', '6', '*',
  '1', '2', '3', '-',
  '0', '.', '^', '+',
]

export default function CalculatorModal({ onClose }) {
  const [expr, setExpr] = useState('')
  const [result, setResult] = useState('')

  const evalNow = () => {
    const v = safeEvaluate(expr)
    setResult(Number.isNaN(v) ? 'Error' : String(v))
  }

  return (
    <div className="fixed bottom-4 right-4 z-[95] w-80 rounded-xl border border-slate-300 bg-white shadow-2xl">
      <header className="flex items-center justify-between border-b border-slate-200 bg-primary-900 px-3 py-2 text-white rounded-t-xl">
        <span className="text-xs font-bold uppercase tracking-wider">Scientific Calculator</span>
        <button type="button" onClick={onClose} aria-label="Close calculator" className="rounded p-1 hover:bg-white/10">
          <X className="size-4" />
        </button>
      </header>
      <div className="p-3 space-y-2">
        <div className="rounded bg-slate-900 p-2.5 text-right font-mono text-white">
          <div className="min-h-5 truncate text-xs text-slate-300">{expr || '0'}</div>
          <div className="min-h-6 text-lg font-bold">{result || '0'}</div>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {KEYS.map((k) => (
            <button key={k} type="button" onClick={() => setExpr((e) => e + k)} className="h-9 rounded border border-slate-200 bg-slate-50 text-xs font-bold text-ink hover:bg-primary-50">
              {k}
            </button>
          ))}
          <button type="button" onClick={() => { setExpr(''); setResult('') }} className="col-span-2 h-9 rounded bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100">
            AC
          </button>
          <button type="button" onClick={() => setExpr((e) => e.slice(0, -1))} className="h-9 rounded bg-slate-100 text-xs font-bold text-slate-700">
            DEL
          </button>
          <button type="button" onClick={evalNow} className="h-9 rounded bg-primary-600 text-sm font-bold text-white hover:bg-primary-700">
            =
          </button>
        </div>
      </div>
    </div>
  )
}
