import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Lock, Play, Search } from 'lucide-react'
import { useStudentTests } from '@/api/student'
import { LoadError, PageLoader } from '@/components/common/LoadState'

export default function AvailableTestsPage() {
  const [examId, setExamId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [scope, setScope] = useState('all')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading, error, refetch } = useStudentTests({
    examId: examId || undefined,
    subjectId: subjectId || undefined,
    scope,
    q: q.trim() || undefined,
    page,
    pageSize: 18,
  })

  if (isLoading && !data) return <PageLoader label="Loading tests catalog…" />
  if (error) return <LoadError error={error} onRetry={refetch} />

  const items = data?.items ?? []
  const exams = data?.facets?.exams ?? []
  const subjects = data?.facets?.subjects ?? []
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / 18))

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder="Search mock test title…"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-primary-600 focus:outline-none"
            />
          </div>
          <select
            value={examId}
            onChange={(e) => {
              setExamId(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Examinations</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
          <select
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Tests' },
            { id: 'unlocked', label: 'Unlocked Only' },
            { id: 'free', label: 'Free Tests' },
            { id: 'locked', label: 'Locked / Upgrade' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setScope(s.id)
                setPage(1)
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                scope === s.id ? 'bg-primary-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No tests matched your selected filters.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((t) => (
            <div key={t.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-primary-700">{t.exam?.name ?? t.series?.title ?? 'ExamCampus'}</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[0.68rem] font-bold uppercase ${
                      t.isFree ? 'bg-emerald-50 text-emerald-700' : t.unlocked ? 'bg-primary-50 text-primary-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {t.isFree ? 'Free' : t.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
                <h3 className="mt-2 line-clamp-2 text-base font-bold text-ink">{t.title}</h3>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>{t.questionCount} Qs</span>
                  <span>{t.totalMarks} Marks</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" /> {t.durationMinutes}m
                  </span>
                </div>
                {t.subjects?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {t.subjects.slice(0, 3).map((s) => (
                      <span key={s.id} className="rounded bg-slate-100 px-2 py-0.5 text-[0.68rem] text-slate-600">
                        {s.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                {t.inProgressAttemptId ? (
                  <Link
                    to={`/cbt/attempts/${t.inProgressAttemptId}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent-500 px-4 py-2 text-xs font-bold text-primary-900 hover:bg-accent-400"
                  >
                    <Play className="size-3.5" /> Continue Attempt
                  </Link>
                ) : t.accessStatus === 'LOCKED' ? (
                  <Link
                    to={t.enrollHref}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary-300 bg-primary-50 px-4 py-2 text-xs font-bold text-primary-800 hover:bg-primary-100"
                  >
                    <Lock className="size-3.5" /> Unlock Series
                  </Link>
                ) : t.canStart ? (
                  <div className="flex w-full gap-2">
                    {t.latestAttemptId && (
                      <Link
                        to={`/results/${t.latestAttemptId}`}
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Scorecard
                      </Link>
                    )}
                    <Link
                      to={`/cbt/tests/${t.id}/instructions`}
                      className="flex-1 rounded-lg bg-primary-600 px-3 py-2 text-center text-xs font-bold text-white hover:bg-primary-700"
                    >
                      {t.accessStatus === 'COMPLETED' ? 'Retake Test' : 'Start Test'}
                    </Link>
                  </div>
                ) : (
                  <span className="w-full rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-500">
                    {t.accessStatus.replaceAll('_', ' ')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40">
            Previous
          </button>
          <span className="text-xs font-semibold text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </div>
  )
}
