import { useEffect, useRef } from 'react'
import { Delete } from 'lucide-react'
import ContentBlockRenderer from '@/components/cbt/ContentBlockRenderer'

const KEYPAD = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-']

const extractDescriptiveText = (val) => (typeof val === 'string' ? val : (val && typeof val === 'object' ? (val.text ?? '') : ''))

/**
 * Reusable Answer Input Renderer independent of question content structure.
 * Supports MCQ_SINGLE, TRUE_FALSE, ASSERTION_REASON, MCQ_MULTI, NUMERIC (with keypad),
 * FILL_BLANK, MATCHING, and DESCRIPTIVE (with Unicode Hindi/English & limits).
 */
export default function AnswerRenderer({ question, value, onChange, language = 'en', disabled = false }) {
  const options = question.options ?? []

  if (['MCQ_SINGLE', 'TRUE_FALSE', 'ASSERTION_REASON'].includes(question.type)) {
    return (
      <div role="radiogroup" aria-label="Answer options" className="space-y-2.5 pt-1">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Options</p>
        {options.map((opt, idx) => {
          const checked = value === opt.id
          return (
            <label
              key={opt.id}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors ${
                checked ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600' : 'border-slate-200 bg-white hover:border-sky-300 hover:bg-slate-50/50'
              } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
            >
              <input type="radio" name={`q-${question.questionId}`} checked={checked} disabled={disabled} onChange={() => onChange(opt.id)} className="mt-1 size-4 shrink-0 accent-sky-600" />
              <span className="mt-0.5 shrink-0 text-sm font-bold text-slate-700">
                {opt.code ?? String.fromCharCode(65 + idx)}.
              </span>
              <div className="min-w-0 flex-1">
                <ContentBlockRenderer content={opt.body} language={language} inline />
              </div>
            </label>
          )
        })}
      </div>
    )
  }

  if (question.type === 'MCQ_MULTI') {
    const picked = Array.isArray(value) ? value : []
    const toggle = (optId) => {
      const next = picked.includes(optId) ? picked.filter((x) => x !== optId) : [...picked, optId]
      onChange(next)
    }
    return (
      <div role="group" aria-label="Multiple choice options" className="space-y-2.5">
        {options.map((opt, idx) => {
          const checked = picked.includes(opt.id)
          return (
            <label
              key={opt.id}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                checked ? 'border-primary-600 bg-primary-50/70 ring-1 ring-primary-600' : 'border-slate-200 bg-white hover:border-primary-300'
              }`}
            >
              <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggle(opt.id)} className="mt-1 size-4 shrink-0 accent-primary-600" />
              <span className="mt-0.5 shrink-0 text-sm font-bold text-slate-700">
                {opt.code ?? String.fromCharCode(65 + idx)}.
              </span>
              <div className="min-w-0 flex-1">
                <ContentBlockRenderer content={opt.body} language={language} inline />
              </div>
            </label>
          )
        })}
      </div>
    )
  }

  if (question.type === 'NUMERIC') {
    const str = value == null ? '' : String(value)
    const press = (k) => {
      if (disabled) return
      if (k === '-' && str.includes('-')) return
      if (k === '-' && str.length > 0) return
      if (k === '.' && str.includes('.')) return
      onChange(str + k)
    }
    return (
      <div className="max-w-xs space-y-3">
        <input
          type="text"
          inputMode="decimal"
          value={str}
          disabled={disabled}
          onChange={(e) => {
            const v = e.target.value
            if (/^-?\d*\.?\d*$/.test(v)) onChange(v)
          }}
          placeholder="Enter numerical answer"
          className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 font-mono text-lg font-semibold text-ink focus:border-primary-600 focus:outline-none"
        />
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          {KEYPAD.map((k) => (
            <button
              key={k}
              type="button"
              disabled={disabled}
              onClick={() => press(k)}
              className="h-10 rounded-md border border-slate-200 bg-white text-base font-bold text-ink shadow-xs hover:bg-primary-50"
            >
              {k}
            </button>
          ))}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(str.slice(0, -1))}
            className="col-span-2 flex h-10 items-center justify-center gap-1 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            <Delete className="size-4" /> Backspace
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange('')}
            className="h-10 rounded-md border border-red-200 bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            Clear
          </button>
        </div>
      </div>
    )
  }

  if (question.type === 'FILL_BLANK') {
    return (
      <div className="max-w-lg">
        <input
          type="text"
          lang={language === 'hi' ? 'hi' : 'en'}
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type your answer…"
          className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-base text-ink focus:border-primary-600 focus:outline-none"
        />
      </div>
    )
  }

  if (question.type === 'MATCHING') {
    const map = typeof value === 'object' && value ? value : {}
    const rows = options.length ? options : [{ id: '1', code: '1' }, { id: '2', code: '2' }, { id: '3', code: '3' }, { id: '4', code: '4' }]
    return (
      <div className="space-y-2 max-w-md">
        {rows.map((opt, idx) => {
          const leftKey = opt.code ?? String(idx + 1)
          return (
            <div key={opt.id} className="flex items-center gap-3 rounded-md border border-slate-200 bg-white px-3 py-2">
              <span className="w-16 text-sm font-bold text-ink">Item {leftKey}</span>
              <span className="text-slate-400">→</span>
              <select
                value={map[leftKey] ?? ''}
                disabled={disabled}
                onChange={(e) => onChange({ ...map, [leftKey]: e.target.value })}
                className="h-9 flex-1 rounded border border-slate-300 bg-white px-2 text-sm"
              >
                <option value="">Select match…</option>
                {['A', 'B', 'C', 'D', 'E', 'F'].map((r) => (
                  <option key={r} value={r}>
                    Option {r}
                  </option>
                ))}
              </select>
            </div>
          )
        })}
      </div>
    )
  }

  if (question.type === 'DESCRIPTIVE') {
    return <DescriptiveAnswerInput question={question} value={value} onChange={onChange} language={language} disabled={disabled} />
  }

  return null
}

function DescriptiveAnswerInput({ question, value, onChange, language, disabled }) {
  const typingStartRef = useRef(null)
  const text = extractDescriptiveText(value)
  const savedWpm = value && typeof value === 'object' ? value.wpm : null

  // Reset typing stopwatch whenever switching to another descriptive question
  useEffect(() => {
    typingStartRef.current = null
  }, [question.questionId])

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0
  const wordLimit = question.rubric?.wordLimit
  const charLimit = question.rubric?.charLimit

  const handleTextChange = (nextText) => {
    if (!nextText) {
      typingStartRef.current = null
      onChange(null)
      return
    }
    const now = Date.now()
    if (!typingStartRef.current) {
      const priorSec = value && typeof value === 'object' ? Number(value.typingSeconds ?? 0) : 0
      typingStartRef.current = now - priorSec * 1000
    }
    const elapsedSec = Math.max(1, Math.round((now - typingStartRef.current) / 1000))
    const words = nextText.trim() ? nextText.trim().split(/\s+/).length : 0
    const minutes = elapsedSec / 60
    const wpm = words > 0 ? Math.round((words / minutes) * 10) / 10 : 0
    const charWpm = nextText.length > 0 ? Math.round((nextText.length / 5 / minutes) * 10) / 10 : 0

    onChange({
      text: nextText,
      wordCount: words,
      wpm,
      charWpm,
      keystrokes: nextText.length,
      typingSeconds: elapsedSec,
    })
  }

  const effectiveLang = language === 'hi' ? 'hi' : 'en'

  return (
    <div className="space-y-2">
      <textarea
        rows={10}
        lang={effectiveLang}
        value={text}
        disabled={disabled}
        maxLength={charLimit || undefined}
        onChange={(e) => handleTextChange(e.target.value)}
        placeholder={
          effectiveLang === 'hi'
            ? 'अपना विस्तृत हिंदी उत्तर यहाँ लिखें… (सबमिट / Save करने पर डेटा सेव होगा)'
            : 'Write your essay response in English… (saved cleanly on Save / Submit)'
        }
        className="w-full rounded-lg border border-slate-300 bg-white p-4 text-base leading-relaxed text-ink focus:border-primary-600 focus:outline-none"
      />
      <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Words: <strong className={wordLimit && wordCount > wordLimit ? 'text-red-600' : 'text-ink'}>{wordCount}</strong>
            {wordLimit ? ` / ${wordLimit}` : ''}
          </span>
          {savedWpm != null && (
            <span className="rounded bg-primary-50 px-2 py-0.5 font-semibold text-primary-800">
              Typing Speed: {savedWpm} WPM
            </span>
          )}
        </div>
        <span>
          Characters: <strong>{text.length}</strong>
          {charLimit ? ` / ${charLimit}` : ''}
        </span>
      </div>
    </div>
  )
}
