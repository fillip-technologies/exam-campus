import { Link } from 'react-router-dom'
import { ArrowRight, Award, Bookmark, CheckCircle2, Clock, Layers, PlayCircle } from 'lucide-react'
import { useStudentOverview } from '@/api/student'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatCountdown } from '@/pages/CBT/hooks/useServerTimer'

function StatTile({ label, value, sub, icon: Icon, to }) {
  const body = (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-primary-200">
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
        <span>{label}</span>
        {Icon && <Icon className="size-4 text-primary-600" />}
      </div>
      <div className="mt-2 text-2xl font-extrabold text-ink">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

export default function StudentOverviewPage() {
  const { data, isLoading, error, refetch } = useStudentOverview()

  if (isLoading) return <PageLoader label="Loading dashboard overview…" />
  if (error) return <LoadError error={error} onRetry={refetch} />
  if (!data) return null

  const st = data.stats ?? {}

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Active Enrollments" value={st.activeEnrollments ?? 0} sub={`${st.activeSeries ?? 0} series · ${st.activePasses ?? 0} passes`} icon={Layers} to="/student/test-series" />
        <StatTile label="Tests Attempted" value={st.testsAttempted ?? 0} sub={`Avg score: ${st.averagePercentage ?? 0}%`} icon={CheckCircle2} to="/student/history" />
        <StatTile label="Overall Accuracy" value={`${st.averageAccuracy ?? 0}%`} sub="Across evaluated tests" icon={Award} to="/student/analytics" />
        <StatTile label="Saved Bookmarks" value={st.bookmarksCount ?? 0} sub={`${st.paidOrdersCount ?? 0} completed orders`} icon={Bookmark} to="/student/bookmarks" />
      </div>

      {data.continueAttempts?.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-900">
            <PlayCircle className="size-4" /> Continue In-Progress Tests
          </h2>
          <div className="mt-3 space-y-2.5">
            {data.continueAttempts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3">
                <div>
                  <div className="font-semibold text-ink">{a.test?.title}</div>
                  <div className="text-xs text-slate-500">
                    {a.test?.exam?.name ?? 'Mock Test'} · Started {new Date(a.startedAt).toLocaleString()}
                  </div>
                </div>
                <Link
                  to={`/cbt/attempts/${a.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent-500 px-4 py-2 text-xs font-bold text-primary-900 hover:bg-accent-400"
                >
                  Continue Test <ArrowRight className="size-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">Recent Test Results</h2>
            <Link to="/student/history" className="text-xs font-semibold text-primary-700 hover:underline">
              View all
            </Link>
          </div>
          {data.recentAttempts?.length ? (
            <div className="mt-3 divide-y divide-slate-100">
              {data.recentAttempts.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ink">{a.test?.title}</div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{a.test?.exam?.name ?? a.test?.kind}</span>
                      <span>•</span>
                      <Clock className="size-3" />
                      <span>{formatCountdown(a.totalTimeSec ?? 0)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {a.score != null && (
                      <span className="font-mono text-sm font-bold text-primary-700">
                        {a.score} / {a.maxScore}
                      </span>
                    )}
                    <Link to={`/results/${a.id}`} className="rounded-md border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      {a.resultAvailable ? 'Scorecard' : a.status}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">You have not completed any tests yet. Pick a free mock or enrolled series to begin!</p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">Active Enrollments</h2>
            <Link to="/student/passes" className="text-xs font-semibold text-primary-700 hover:underline">
              Manage all
            </Link>
          </div>
          {data.activeEnrollments?.length ? (
            <div className="mt-3 space-y-2.5">
              {data.activeEnrollments.map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ink">{e.series?.title ?? e.pass?.title}</div>
                    <div className="text-xs text-slate-500">
                      {e.productType} · Valid till {new Date(e.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                  <Link
                    to={e.productType === 'SERIES' ? '/student/test-series' : '/student/passes'}
                    className="shrink-0 text-xs font-semibold text-primary-700 hover:underline"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 space-y-3 text-sm text-slate-500">
              <p>No active paid series or pass enrollments yet.</p>
              <Link to="/test-series" className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-xs font-bold text-white hover:bg-primary-700">
                Browse Test Series <ArrowRight className="size-3.5" />
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
