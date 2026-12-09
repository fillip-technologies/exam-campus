import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Keyboard, Lock, Play } from 'lucide-react'
import { useTypingPassages } from '@/api/typing'
import { LoadError, PageLoader } from '@/components/common/LoadState'

export default function TypingListPage() {
  const [language, setLanguage] = useState('')
  const { data, isLoading, error, refetch } = useTypingPassages(language || undefined)

  if (isLoading && !data) return <PageLoader label="Loading typing skill tests…" />
  if (error) return <LoadError error={error} onRetry={refetch} />

  const items = data?.items ?? []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Keyboard className="size-5 text-primary-600" /> Typing Skill Tests (English & Hindi)
          </h2>
          <p className="text-xs text-slate-500">Supports QWERTY, Hindi InScript & Remington GAIL layouts with GWPM, NWPM & SSC/RRB accuracy rules.</p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
          {[
            { id: '', label: 'All' },
            { id: 'en', label: 'English' },
            { id: 'hi', label: 'Hindi' },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLanguage(l.id)}
              className={`rounded-md px-3 py-1.5 ${language === l.id ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No typing test passages published yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded bg-primary-50 px-2 py-0.5 uppercase text-primary-700">
                    {p.language === 'hi' ? 'Hindi' : 'English'}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">{p.keyboardLayout.replace('_', ' ')}</span>
                  {!p.allowBackspace && (
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">No Backspace</span>
                  )}
                </div>
                <h3 className="mt-2 text-base font-bold text-ink">{p.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {p.wordCount} words · {Math.round(p.durationSeconds / 60)} min · Target ≥ {p.qualifyingNetWpm} WPM
                </p>

                {p.lastAttempt && (
                  <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    Last attempt: <strong className="text-ink">{p.lastAttempt.netWpm} Net WPM</strong> · {p.lastAttempt.accuracy}% accuracy ·{' '}
                    <span className={p.lastAttempt.qualified ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                      {p.lastAttempt.qualified ? 'Qualified' : 'Not Qualified'}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                {p.unlocked ? (
                  <Link
                    to={`/typing/${p.id}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-xs font-bold text-white hover:bg-primary-700"
                  >
                    <Play className="size-3.5" /> Start Typing Test
                  </Link>
                ) : (
                  <Link
                    to={p.enrollHref}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary-300 bg-primary-50 px-4 py-2 text-xs font-bold text-primary-800 hover:bg-primary-100"
                  >
                    <Lock className="size-3.5" /> {p.lockReason || 'Unlock Series to Access'}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
