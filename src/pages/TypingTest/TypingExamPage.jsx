import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock, Eye, EyeOff, Keyboard, RotateCcw, Send, XCircle } from 'lucide-react'
import { useSubmitTyping, useTypingSession } from '@/api/typing'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatCountdown } from '@/pages/CBT/hooks/useServerTimer'
import { getLayoutReferencePairs, mapKeystrokeForLayout } from './keyboardLayouts'

export default function TypingExamPage() {
  const { passageId } = useParams()
  const { data: passage, isLoading, error, refetch } = useTypingSession(passageId)
  const submitMut = useSubmitTyping(passageId)

  const [typedText, setTypedText] = useState('')
  const [started, setStarted] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [result, setResult] = useState(null)
  const [showKeyMap, setShowKeyMap] = useState(false)
  const submittedRef = useRef(false)
  const textareaRef = useRef(null)

  useEffect(() => {
    if (passage) {
      setSecondsLeft(passage.durationSeconds)
    }
  }, [passage])

  useEffect(() => {
    if (!started || result || !passage) return
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t)
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [started, result, passage])

  const handleSubmit = async (isAuto = false) => {
    if (!passage || submittedRef.current) return
    submittedRef.current = true
    const elapsed = Math.max(1, passage.durationSeconds - (isAuto ? 0 : secondsLeft))
    try {
      const res = await submitMut.mutateAsync({ typedText, elapsedSeconds: elapsed })
      setResult(res)
    } catch {
      submittedRef.current = false
    }
  }

  useEffect(() => {
    if (started && secondsLeft === 0 && !submittedRef.current && passage) {
      handleSubmit(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, secondsLeft, passage])

  const refWords = useMemo(() => (passage?.passageText ?? '').trim().split(/\s+/).filter(Boolean), [passage])
  const typedWords = useMemo(() => typedText.trim().split(/\s+/).filter(Boolean), [typedText])

  if (isLoading) return <PageLoader label="Loading typing environment…" />
  if (error) return <LoadError error={error} onRetry={refetch} className="my-12" />
  if (!passage) return null

  const onKeyDown = (e) => {
    if (!started) setStarted(true)

    if (!passage.allowBackspace && (e.key === 'Backspace' || e.key === 'Delete')) {
      e.preventDefault()
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return

    const mapped = mapKeystrokeForLayout(e.key, passage.language, passage.keyboardLayout)
    if (mapped) {
      e.preventDefault()
      const el = textareaRef.current
      const start = el ? el.selectionStart : typedText.length
      const end = el ? el.selectionEnd : typedText.length
      const next = typedText.slice(0, start) + mapped + typedText.slice(end)
      setTypedText(next)
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + mapped.length
          textareaRef.current.selectionEnd = start + mapped.length
        }
      })
    }
  }

  if (result) {
    return (
      <section className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-700">
                {result.language === 'hi' ? 'Hindi' : 'English'} · {result.keyboardLayout}
              </span>
              <h1 className="mt-1 text-2xl font-extrabold text-ink">{result.passageTitle}</h1>
            </div>
            <div
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold ${
                result.qualified ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
              }`}
            >
              {result.qualified ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
              {result.qualified ? 'Qualified' : `Below Target (${result.qualifyingNetWpm} WPM)`}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-primary-200 bg-primary-50/70 p-4 text-center">
              <div className="text-xs font-semibold uppercase text-primary-800">Net Speed</div>
              <div className="mt-1 text-2xl font-extrabold text-primary-900">{result.netWpm} WPM</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <div className="text-xs font-semibold uppercase text-slate-500">Gross Speed</div>
              <div className="mt-1 text-2xl font-extrabold text-ink">{result.grossWpm} WPM</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center">
              <div className="text-xs font-semibold uppercase text-emerald-800">Accuracy</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-900">{result.accuracy}%</div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-center">
              <div className="text-xs font-semibold uppercase text-rose-800">Error %</div>
              <div className="mt-1 text-2xl font-extrabold text-rose-900">{result.errorPercent}%</div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-center text-xs sm:grid-cols-5">
            <div>
              <div className="text-slate-500">Keystrokes</div>
              <div className="mt-0.5 text-base font-bold text-ink">{result.keystrokes}</div>
            </div>
            <div>
              <div className="text-emerald-700">Correct Words</div>
              <div className="mt-0.5 text-base font-bold text-emerald-800">{result.correctWords}</div>
            </div>
            <div>
              <div className="text-rose-700">Incorrect</div>
              <div className="mt-0.5 text-base font-bold text-rose-700">{result.incorrectWords}</div>
            </div>
            <div>
              <div className="text-amber-700">Missing</div>
              <div className="mt-0.5 text-base font-bold text-amber-800">{result.missingWords}</div>
            </div>
            <div>
              <div className="text-slate-600">Extra</div>
              <div className="mt-0.5 text-base font-bold text-ink">{result.extraWords}</div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                submittedRef.current = false
                setResult(null)
                setTypedText('')
                setStarted(false)
                setSecondsLeft(passage.durationSeconds)
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-700"
            >
              <RotateCcw className="size-4" /> Retry Passage
            </button>
            <Link to="/student/typing" className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              All Typing Tests
            </Link>
          </div>
        </div>
      </section>
    )
  }

  const activeWordIdx = typedText.endsWith(' ') ? typedWords.length : Math.max(0, typedWords.length - 1)

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/student/typing" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
              <ArrowLeft className="size-4" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-ink">{passage.title}</h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{passage.language === 'hi' ? 'Hindi' : 'English'}</span>
                <span>•</span>
                <span className="font-semibold text-primary-700">{passage.keyboardLayout.replace('_', ' ')}</span>
                {!passage.allowBackspace && <span className="text-rose-600">• Backspace Disabled</span>}
                {!passage.allowCopyPaste && <span>• Copy/Paste Locked</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {passage.language === 'hi' && passage.keyboardLayout !== 'QWERTY' && (
              <button
                type="button"
                onClick={() => setShowKeyMap((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {showKeyMap ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                Layout Guide
              </button>
            )}
            <div className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-mono text-sm font-bold ${secondsLeft <= 30 ? 'bg-rose-100 text-rose-800' : 'bg-primary-50 text-primary-800'}`}>
              <Clock className="size-4" />
              {formatCountdown(secondsLeft)}
            </div>
            <button
              type="button"
              disabled={submitMut.isPending}
              onClick={() => handleSubmit(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="size-3.5" /> {submitMut.isPending ? 'Evaluating…' : 'Submit Test'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        {showKeyMap && (
          <div className="rounded-xl border border-primary-200 bg-white p-4 shadow-xs">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-primary-800">
              <Keyboard className="size-4" /> {passage.keyboardLayout.replace('_', ' ')} Key Mapping Preview
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {getLayoutReferencePairs(passage.keyboardLayout).map(([k, ch]) => (
                <span key={k} className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono">
                  <strong className="text-slate-500">{k}</strong> → <span className="text-sm font-bold text-ink">{ch}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-2 flex justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Reference Passage</span>
            <span>{typedWords.length} / {refWords.length} words typed</span>
          </div>
          <div
            lang={passage.language}
            className="max-h-56 select-none overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-lg leading-loose text-ink"
          >
            {refWords.map((w, idx) => (
              <span
                key={`${w}-${idx}`}
                className={`mr-1.5 inline-block rounded px-0.5 ${
                  idx === activeWordIdx
                    ? 'bg-primary-200 text-primary-950 font-semibold'
                    : idx < activeWordIdx
                      ? typedWords[idx] === w
                        ? 'text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                      : ''
                }`}
              >
                {w}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            {started ? 'Timer Running — Type Exact Words Above' : 'Click Here & Start Typing to Begin Timer'}
          </label>
          <textarea
            ref={textareaRef}
            lang={passage.language}
            rows={7}
            value={typedText}
            onChange={(e) => {
              if (!started) setStarted(true)
              setTypedText(e.target.value)
            }}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              if (!passage.allowCopyPaste) e.preventDefault()
            }}
            onCopy={(e) => {
              if (!passage.allowCopyPaste) e.preventDefault()
            }}
            autoComplete={passage.allowAutocomplete ? 'on' : 'off'}
            autoCorrect={passage.allowAutocomplete ? 'on' : 'off'}
            spellCheck={passage.allowAutocomplete}
            placeholder="Start typing here…"
            className="w-full rounded-xl border border-slate-300 p-4 text-lg leading-relaxed text-ink focus:border-primary-600 focus:outline-none"
          />
          {submitMut.error && <p className="mt-2 text-xs font-semibold text-rose-600">{submitMut.error.message}</p>}
        </div>
      </main>
    </div>
  )
}
