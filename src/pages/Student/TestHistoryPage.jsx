import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, BookOpenCheck, Play } from 'lucide-react'
import { useStudentHistory } from '@/api/student'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatCountdown } from '@/pages/CBT/hooks/useServerTimer'

export default function TestHistoryPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const { data, isLoading, error, refetch } = useStudentHistory({ status: status || undefined, page, pageSize: 20 })

  if (isLoading && !data) return <PageLoader label="Loading test history…" />
  if (error) return <LoadError error={error} onRetry={refetch} />

  const items = data?.items ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">Test Attempt History ({data?.total ?? 0})</h2>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESULT_PUBLISHED">Result Published</option>
          <option value="EVALUATED">Evaluated</option>
          <option value="EVALUATING">Pending Evaluation</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No test attempts found yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Test</th>
                  <th className="px-3 py-3">Attempted On</th>
                  <th className="px-3 py-3 text-right">Score</th>
                  <th className="px-3 py-3 text-right">Accuracy</th>
                  <th className="px-3 py-3 text-right">Time</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{a.test?.title}</div>
                      <div className="text-xs text-slate-500">
                        {a.test?.exam?.name ?? a.test?.series?.title ?? a.test?.kind} · {a.status}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{new Date(a.startedAt).toLocaleString()}</td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-ink">
                      {a.score != null ? `${a.score} / ${a.maxScore}` : '—'}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">{a.accuracy != null ? `${a.accuracy}%` : '—'}</td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-slate-500">{formatCountdown(a.totalTimeSec ?? 0)}</td>
                    <td className="px-4 py-3 text-right">
                      {a.status === 'IN_PROGRESS' ? (
                        <Link
                          to={`/cbt/attempts/${a.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-accent-500 px-3 py-1.5 text-xs font-bold text-primary-900 hover:bg-accent-400"
                        >
                          <Play className="size-3.5" /> Resume
                        </Link>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/results/${a.id}`}
                            className="rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700"
                          >
                            Scorecard
                          </Link>
                          {a.solutionsAvailable && (
                            <Link
                              to={`/results/${a.id}/solutions`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <BookOpenCheck className="size-3.5" /> Solutions
                            </Link>
                          )}
                          {a.resultAvailable && (
                            <Link
                              to={`/results/${a.id}/analytics`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <BarChart3 className="size-3.5" /> Analytics
                            </Link>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
