import { useState } from 'react'
import { Bookmark, CheckCircle2, Languages, Trash2 } from 'lucide-react'
import { useRemoveBookmark, useStudentBookmarks } from '@/api/student'
import ContentBlockRenderer from '@/components/cbt/ContentBlockRenderer'
import { LoadError, PageLoader } from '@/components/common/LoadState'

export default function BookmarksPage() {
  const { data, isLoading, error, refetch } = useStudentBookmarks()
  const removeBm = useRemoveBookmark()
  const [lang, setLang] = useState('bilingual')

  if (isLoading) return <PageLoader label="Loading bookmarked questions…" />
  if (error) return <LoadError error={error} onRetry={refetch} />

  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
          <Bookmark className="size-5 text-amber-500" /> Saved Questions ({items.length})
        </h2>
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
          <Languages className="mx-2 size-3.5 text-slate-500" />
          {[
            { id: 'en', label: 'EN' },
            { id: 'hi', label: 'HI' },
            { id: 'bilingual', label: 'Both' },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLang(l.id)}
              className={`rounded-md px-2.5 py-1 ${lang === l.id ? 'bg-primary-50 text-primary-700' : 'text-slate-600'}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No bookmarked questions yet. Bookmark important or tricky questions from any Solutions page for quick revision.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((b) => (
            <article key={b.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-600">
                  {b.question.subjectName && <span className="rounded bg-primary-50 px-2 py-0.5 text-primary-700">{b.question.subjectName}</span>}
                  {b.question.topicName && <span>• {b.question.topicName}</span>}
                  <span className="text-slate-400">Saved {new Date(b.createdAt).toLocaleDateString()}</span>
                </div>
                <button
                  type="button"
                  disabled={removeBm.isPending}
                  onClick={() => removeBm.mutate(b.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="size-3.5" /> Remove
                </button>
              </div>

              <div className="mt-4 text-sm">
                <ContentBlockRenderer content={b.question.body} language={lang} />
              </div>

              {b.question.options?.length > 0 && (
                <div className="mt-3 space-y-2">
                  {b.question.options.map((opt) => (
                    <div
                      key={opt.id}
                      className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-sm ${
                        opt.isCorrect ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span className="font-bold text-slate-700">{opt.code ?? ''}.</span>
                        <ContentBlockRenderer content={opt.body} language={lang} inline />
                      </div>
                      {opt.isCorrect && <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />}
                    </div>
                  ))}
                </div>
              )}

              {b.question.explanation && (
                <div className="mt-4 rounded-xl border border-primary-100 bg-primary-50/40 p-4 text-sm">
                  <div className="mb-1 text-xs font-bold uppercase text-primary-800">Explanation</div>
                  <ContentBlockRenderer content={b.question.explanation} language={lang} />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
