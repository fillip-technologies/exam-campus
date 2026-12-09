import { Link } from 'react-router-dom'
import { BarChart3, Clock, Flame, TrendingDown, TrendingUp } from 'lucide-react'
import { useStudentAnalytics } from '@/api/student'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatCountdown } from '@/pages/CBT/hooks/useServerTimer'

export default function StudentAnalyticsPage() {
  const { data, isLoading, error, refetch } = useStudentAnalytics()

  if (isLoading) return <PageLoader label="Analyzing your exam performance…" />
  if (error) return <LoadError error={error} onRetry={refetch} />
  if (!data) return null

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Evaluated Attempts</div>
          <div className="mt-2 text-2xl font-extrabold text-ink">{data.totalAttempts}</div>
        </div>
        <div className="rounded-2xl border border-primary-200 bg-primary-50/70 p-5 shadow-xs">
          <div className="text-xs font-semibold uppercase text-primary-800">Average Score</div>
          <div className="mt-2 text-2xl font-extrabold text-primary-900">{data.averagePercentage}%</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-xs">
          <div className="text-xs font-semibold uppercase text-emerald-800">Average Accuracy</div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-900">{data.averageAccuracy}%</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Practice Time</span>
            <Clock className="size-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-ink">{formatCountdown(data.totalTimeSec ?? 0)}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
            <TrendingUp className="size-4 text-primary-600" /> Recent Score Trend
          </h2>
          {data.trend?.length ? (
            <div className="mt-4 space-y-3">
              {data.trend.map((t) => (
                <div key={t.attemptId}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <Link to={`/results/${t.attemptId}`} className="truncate pr-3 font-semibold text-ink hover:text-primary-700 hover:underline">
                      {t.testTitle}
                    </Link>
                    <span className="shrink-0 font-mono font-bold text-primary-700">
                      {t.percentage}% ({t.score}/{t.maxScore})
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-primary-600" style={{ width: `${Math.max(4, Math.min(100, t.percentage))}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Complete evaluated mock tests to unlock your score trend chart.</p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
            <BarChart3 className="size-4 text-primary-600" /> Strong vs Focus Subjects
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <Flame className="size-3.5" /> Strong Subjects
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                {(data.strongSubjects ?? []).map((s) => (
                  <li key={s.subject} className="flex justify-between">
                    <span className="truncate pr-2">{s.subject}</span>
                    <span className="font-bold text-emerald-700">{s.accuracy}%</span>
                  </li>
                ))}
                {!data.strongSubjects?.length && <li className="text-slate-400">No subjects at ≥70% yet.</li>}
              </ul>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                <TrendingDown className="size-3.5" /> Needs Improvement
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                {(data.weakSubjects ?? []).map((s) => (
                  <li key={s.subject} className="flex justify-between">
                    <span className="truncate pr-2">{s.subject}</span>
                    <span className="font-bold text-rose-700">{s.accuracy}%</span>
                  </li>
                ))}
                {!data.weakSubjects?.length && <li className="text-slate-400">No weak subjects flagged.</li>}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {data.subjects?.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-ink">Subject-Wise Cumulative Accuracy</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-3 py-3 text-right">Questions</th>
                  <th className="px-3 py-3 text-right text-emerald-700">Correct</th>
                  <th className="px-3 py-3 text-right text-rose-700">Incorrect</th>
                  <th className="px-3 py-3 text-right">Accuracy</th>
                  <th className="px-4 py-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.subjects.map((s) => (
                  <tr key={s.subject}>
                    <td className="px-4 py-3 font-semibold text-ink">{s.subject}</td>
                    <td className="px-3 py-3 text-right text-slate-600">{s.total}</td>
                    <td className="px-3 py-3 text-right font-semibold text-emerald-700">{s.correct}</td>
                    <td className="px-3 py-3 text-right font-semibold text-rose-600">{s.incorrect}</td>
                    <td className="px-3 py-3 text-right font-bold">{s.accuracy}%</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500">{formatCountdown(s.timeSec)}</td>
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
