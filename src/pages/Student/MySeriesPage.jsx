import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Clock, Layers, Play } from 'lucide-react'
import { useStudentTestSeries } from '@/api/student'
import { LoadError, PageLoader } from '@/components/common/LoadState'

function TestActionButton({ test }) {
  if (test.inProgressAttemptId) {
    return (
      <Link
        to={`/cbt/attempts/${test.inProgressAttemptId}`}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent-500 px-3.5 py-1.5 text-xs font-bold text-primary-900 hover:bg-accent-400"
      >
        <Play className="size-3.5" /> Continue
      </Link>
    )
  }
  if (!test.canStart) {
    return <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">{test.accessStatus}</span>
  }
  return (
    <div className="flex items-center gap-2">
      {test.latestAttemptId && (
        <Link
          to={`/results/${test.latestAttemptId}`}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Result
        </Link>
      )}
      <Link
        to={`/cbt/tests/${test.id}/instructions`}
        className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-primary-700"
      >
        {test.accessStatus === 'COMPLETED' ? 'Retake' : 'Start Test'}
      </Link>
    </div>
  )
}

export default function MySeriesPage() {
  const { data, isLoading, error, refetch } = useStudentTestSeries()
  const [expandedId, setExpandedId] = useState(null)

  if (isLoading) return <PageLoader label="Loading your test series…" />
  if (error) return <LoadError error={error} onRetry={refetch} />

  const items = data?.items ?? []

  if (!items.length) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <Layers className="mx-auto size-10 text-slate-400" />
        <h2 className="mt-3 text-lg font-bold text-ink">No Unlocked Test Series Yet</h2>
        <p className="mt-1 text-sm text-slate-500">
          Purchase a Test Series or ExamCampus Pass and it will appear here immediately with all unlocked mock tests.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/test-series" className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-700">
            Explore Test Series <ArrowRight className="size-4" />
          </Link>
          <Link to="/student/tests" className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Try Free Tests
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-ink">My Test Series ({items.length})</h2>
        <span className="text-xs text-slate-500">Includes direct purchases & tests unlocked by active Passes</span>
      </div>

      {items.map((series, idx) => {
        const isOpen = expandedId === series.id || (expandedId === null && idx === 0)
        return (
          <div key={series.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <button
              type="button"
              onClick={() => setExpandedId(isOpen ? '__none__' : series.id)}
              className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-slate-50/70"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary-700">
                  {series.examName && <span>{series.examName}</span>}
                  {series.stageTag && <span className="rounded bg-primary-50 px-2 py-0.5">{series.stageTag}</span>}
                  <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">{series.unlockedBy}</span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-ink">{series.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {series.completedCount} / {series.testCount} completed · Valid till {new Date(series.expiresAt).toLocaleDateString()}
                </p>
              </div>
              {isOpen ? <ChevronUp className="size-5 text-slate-400" /> : <ChevronDown className="size-5 text-slate-400" />}
            </button>

            {isOpen && (
              <div className="border-t border-slate-100 divide-y divide-slate-100">
                {series.tests.length === 0 ? (
                  <p className="px-6 py-4 text-sm text-slate-500">Tests in this series are being published soon.</p>
                ) : (
                  series.tests.map((t) => (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm hover:bg-slate-50/50">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{t.title}</span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[0.68rem] font-semibold uppercase text-slate-600">
                            {t.kind.replaceAll('_', ' ')}
                          </span>
                          {t.accessStatus === 'COMPLETED' && <CheckCircle2 className="size-4 text-emerald-600" />}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span>{t.questionCount} Qs</span>
                          <span>{t.totalMarks} Marks</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" /> {t.durationMinutes} min
                          </span>
                          {t.subjects?.length > 0 && <span>· {t.subjects.join(', ')}</span>}
                        </div>
                      </div>
                      <TestActionButton test={t} />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
