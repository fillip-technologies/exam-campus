import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, CheckCircle2, Flag, Languages, XCircle } from 'lucide-react'
import { useReportQuestion, useSolutions, useToggleBookmark } from '@/api/results'
import ContentBlockRenderer from '@/components/cbt/ContentBlockRenderer'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatCountdown } from '@/pages/CBT/hooks/useServerTimer'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'correct', label: 'Correct' },
  { id: 'incorrect', label: 'Incorrect' },
  { id: 'unattempted', label: 'Unattempted' },
  { id: 'marked', label: 'Marked for Review' },
  { id: 'bookmarked', label: 'Bookmarked' },
]

function ReportModal({ question, onClose, onSubmit, isPending }) {
  const [reason, setReason] = useState('Wrong Answer Key')
  const [details, setDetails] = useState('')
  if (!question) return null

  const submit = (e) => {
    e.preventDefault()
    onSubmit({ questionId: question.questionId, reason, details: details.trim() || undefined }, { onSuccess: onClose })
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-label="Report question issue">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-ink">Report Question #{question.order}</h3>
        <p className="mt-1 text-xs text-slate-500">Flag translation issues, typos, missing diagrams, or answer key errors.</p>
        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Reason</label>
            <select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option>Wrong Answer Key</option>
              <option>Question Typo / Incomplete</option>
              <option>Hindi Translation Mismatch</option>
              <option>Formula / Image Display Issue</option>
              <option>Incorrect Solution Explanation</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Details (optional)</label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain what needs correction…"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={isPending} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
            {isPending ? 'Submitting…' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function SolutionsPage() {
  const { attemptId } = useParams()
  const { data, isLoading, error, refetch } = useSolutions(attemptId)
  const toggleBookmark = useToggleBookmark(attemptId)
  const reportMutation = useReportQuestion(attemptId)

  const [lang, setLang] = useState('bilingual')
  const [filter, setFilter] = useState('all')
  const [subject, setSubject] = useState('all')
  const [reporting, setReporting] = useState(null)
  const [reportedBanner, setReportedBanner] = useState('')

  const subjects = useMemo(() => {
    const set = new Set((data?.items ?? []).map((q) => q.subjectName).filter(Boolean))
    return ['all', ...set]
  }, [data])

  const filtered = useMemo(() => {
    return (data?.items ?? []).filter((q) => {
      if (subject !== 'all' && q.subjectName !== subject) return false
      if (filter === 'correct') return q.isCorrect === true
      if (filter === 'incorrect') return q.isCorrect === false
      if (filter === 'unattempted') return q.isCorrect === null
      if (filter === 'marked') return Boolean(q.markedReview)
      if (filter === 'bookmarked') return Boolean(q.bookmarked)
      return true
    })
  }, [data, filter, subject])

  if (isLoading) return <PageLoader label="Loading detailed solutions…" />
  if (error) return <LoadError error={error} onRetry={refetch} className="my-12" />
  if (!data) return null

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <Link to={`/results/${attemptId}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 hover:underline">
            <ArrowLeft className="size-3.5" /> Back to Scorecard
          </Link>
          <h1 className="mt-1 text-xl font-bold text-ink">{data.test?.title} — Solutions</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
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
                className={`rounded-md px-2.5 py-1 ${lang === l.id ? 'bg-white text-primary-700 shadow-xs' : 'text-slate-600'}`}
              >
                {l.label}
              </button>
            ))}
          </div>
          {subjects.length > 2 && (
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s === 'all' ? 'All Subjects' : s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {reportedBanner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">{reportedBanner}</div>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === f.id ? 'bg-primary-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No questions match the selected filter.
        </div>
      )}

      <div className="space-y-5">
        {filtered.map((q) => {
          const selectedArr = Array.isArray(q.selected) ? q.selected.map(String) : q.selected != null && typeof q.selected !== 'object' ? [String(q.selected)] : []
          const correctSet = new Set((q.correctOptionIds ?? []).map(String))

          return (
            <article key={q.questionId} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-ink">Q{q.order}</span>
                  {q.subjectName && <span className="text-slate-600">{q.subjectName}</span>}
                  {q.topicName && <span className="text-slate-400">• {q.topicName}</span>}
                  <span
                    className={`rounded-full px-2.5 py-0.5 ${
                      q.isCorrect === true
                        ? 'bg-emerald-50 text-emerald-700'
                        : q.isCorrect === false
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {q.isCorrect === true ? `Correct (+${q.marksAwarded})` : q.isCorrect === false ? `Incorrect (${q.marksAwarded})` : 'Unattempted (0)'}
                  </span>
                  <span className="font-mono text-slate-400">Time: {formatCountdown(q.timeSpentSec)}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleBookmark.mutate(q.questionId)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      q.bookmarked ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Bookmark className={`size-3.5 ${q.bookmarked ? 'fill-amber-500 text-amber-500' : ''}`} />
                    {q.bookmarked ? 'Saved' : 'Bookmark'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReporting(q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <Flag className="size-3.5" /> Report
                  </button>
                </div>
              </div>

              {q.passage && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  {q.passage.title && <div className="mb-1 font-bold text-slate-700">{q.passage.title}</div>}
                  <ContentBlockRenderer content={q.passage.content} language={lang} />
                </div>
              )}

              <div className="mt-4 text-sm">
                <ContentBlockRenderer content={q.body} language={lang} />
              </div>

              {q.options?.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {q.options.map((opt) => {
                    const isPicked = selectedArr.includes(String(opt.id))
                    const isAnswer = correctSet.has(String(opt.id))
                    let cls = 'border-slate-200 bg-white'
                    if (isAnswer) cls = 'border-emerald-300 bg-emerald-50/70'
                    else if (isPicked && !isAnswer) cls = 'border-rose-300 bg-rose-50/70'
                    return (
                      <div key={opt.id} className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-sm ${cls}`}>
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 font-bold text-slate-700">{opt.code}.</span>
                          <ContentBlockRenderer content={opt.body} language={lang} inline />
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                          {isPicked && <span className="rounded bg-slate-900 px-2 py-0.5 text-white">Your Answer</span>}
                          {isAnswer && <CheckCircle2 className="size-4 text-emerald-600" />}
                          {isPicked && !isAnswer && <XCircle className="size-4 text-rose-600" />}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-2">
                  <div>
                    <div className="text-xs font-semibold uppercase text-slate-500">Your Response</div>
                    {q.selected && typeof q.selected === 'object' && 'text' in q.selected ? (
                      <div className="mt-1 space-y-1">
                        <p className="whitespace-pre-wrap text-sm text-ink">{q.selected.text}</p>
                        <div className="flex flex-wrap gap-2 text-xs text-primary-700 font-semibold">
                          <span>Words: {q.selected.wordCount ?? 0}</span>
                          {q.selected.wpm != null && <span>• Speed: {q.selected.wpm} WPM</span>}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1 font-mono font-semibold text-ink">{q.selected != null ? JSON.stringify(q.selected) : '—'}</div>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase text-emerald-700">Correct Answer</div>
                    <div className="mt-1 font-mono font-semibold text-emerald-800">
                      {q.numericMin != null && q.numericMax != null
                        ? `${q.numericMin} to ${q.numericMax}`
                        : q.numericAnswer != null
                          ? String(q.numericAnswer)
                          : q.acceptedAnswers?.acceptedAnswers?.join(' / ') ?? (q.answerKey ? JSON.stringify(q.answerKey) : 'Manual / Descriptive')}
                    </div>
                  </div>
                </div>
              )}

              {q.explanation && (
                <div className="mt-4 rounded-xl border border-primary-100 bg-primary-50/50 p-4 text-sm">
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-primary-800">Detailed Solution</div>
                  <ContentBlockRenderer content={q.explanation} language={lang} />
                </div>
              )}
            </article>
          )
        })}
      </div>

      <ReportModal
        question={reporting}
        onClose={() => setReporting(null)}
        isPending={reportMutation.isPending}
        onSubmit={(payload, opts) =>
          reportMutation.mutate(payload, {
            ...opts,
            onSuccess: () => {
              setReportedBanner(`Thank you — report submitted for Q${reporting?.order}.`)
              opts?.onSuccess?.()
            },
          })
        }
      />
    </div>
  )
}
