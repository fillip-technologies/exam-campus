import { Link } from 'react-router-dom'
import { Award, CheckCircle2, Layers } from 'lucide-react'
import { useStudentEnrollments } from '@/api/student'
import { LoadError, PageLoader } from '@/components/common/LoadState'

const badgeCls = (status) => {
  if (status === 'ACTIVE') return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  if (status === 'REVOKED') return 'bg-rose-50 text-rose-700 border-rose-200'
  return 'bg-amber-50 text-amber-800 border-amber-200'
}

export default function MyPassesPage() {
  const { data, isLoading, error, refetch } = useStudentEnrollments()

  if (isLoading) return <PageLoader label="Loading passes & enrollments…" />
  if (error) return <LoadError error={error} onRetry={refetch} />

  const passes = data?.passEnrollments ?? []
  const series = data?.seriesEnrollments ?? []

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Award className="size-5 text-primary-600" /> My Passes ({passes.length})
          </h2>
          <Link to="/enroll/pass" className="text-xs font-semibold text-primary-700 hover:underline">
            Explore ExamCampus Pass
          </Link>
        </div>

        {passes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            You do not have any Pass enrollments yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {passes.map((e) => (
              <div key={e.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-ink">{e.pass?.title ?? 'ExamCampus Pass'}</h3>
                    <p className="text-xs text-slate-500">
                      Source: {e.source} · Valid till {new Date(e.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeCls(e.status)}`}>{e.status}</span>
                </div>

                <div className="mt-3 text-xs text-slate-600">
                  {e.pass?.allExams ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="size-3.5" /> Unlocks all published exams & test series
                    </span>
                  ) : (
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-700">Unlocked Scope:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(e.pass?.entitlements ?? []).map((ent) => (
                          <span key={ent.id} className="rounded bg-primary-50 px-2 py-0.5 text-primary-800">
                            {ent.series?.title ?? ent.exam?.name ?? ent.category?.label ?? ent.subject?.name ?? 'Scoped'}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {e.status === 'ACTIVE' && (
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <Link to="/student/test-series" className="text-xs font-bold text-primary-700 hover:underline">
                      View Unlocked Series & Tests →
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
          <Layers className="size-5 text-primary-600" /> Direct Series Enrollments ({series.length})
        </h2>

        {series.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No direct Test Series enrollments yet.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Test Series</th>
                  <th className="px-3 py-3">Source</th>
                  <th className="px-3 py-3">Started</th>
                  <th className="px-3 py-3">Expires</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {series.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{e.series?.title}</div>
                      <div className="text-xs text-slate-500">
                        {e.series?.exam?.name ?? 'All'} · {e.series?.publishedTestCount ?? 0} tests
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-slate-600">{e.source}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{new Date(e.startsAt).toLocaleDateString()}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{new Date(e.expiresAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeCls(e.status)}`}>{e.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
