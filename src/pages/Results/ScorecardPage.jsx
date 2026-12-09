import { Link, useParams } from 'react-router-dom'
import { Award, BarChart3, BookOpenCheck, CheckCircle2, Clock, Lock, MinusCircle, Printer, Trophy, XCircle } from 'lucide-react'
import { useScorecard } from '@/api/results'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatCountdown } from '@/pages/CBT/hooks/useServerTimer'

function StatCard({ label, value, sub, icon: Icon, tone = 'slate' }) {
  const tones = {
    slate: 'border-slate-200 bg-white text-slate-700',
    primary: 'border-primary-200 bg-primary-50/70 text-primary-900',
    emerald: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
    amber: 'border-amber-200 bg-amber-50/70 text-amber-900',
  }
  return (
    <div className={`rounded-xl border p-4 shadow-xs ${tones[tone] ?? tones.slate}`}>
      <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide opacity-75">
        <span>{label}</span>
        {Icon && <Icon className="size-4 opacity-80" />}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-xs opacity-75">{sub}</div>}
    </div>
  )
}

function BreakdownTable({ title, rows }) {
  if (!rows?.length) return null
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">{title}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-3 py-3 text-right">Questions</th>
              <th className="px-3 py-3 text-right text-emerald-700">Correct</th>
              <th className="px-3 py-3 text-right text-rose-700">Incorrect</th>
              <th className="px-3 py-3 text-right">Skipped</th>
              <th className="px-3 py-3 text-right">Score</th>
              <th className="px-4 py-3 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const attempted = r.correct + r.incorrect
              const acc = attempted > 0 ? Math.round((r.correct / attempted) * 100) : 0
              return (
                <tr key={r.name} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-ink">
                    {r.name}
                    <span className="ml-2 text-xs text-slate-400">({acc}% acc)</span>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-600">{r.total}</td>
                  <td className="px-3 py-3 text-right font-semibold text-emerald-700">{r.correct}</td>
                  <td className="px-3 py-3 text-right font-semibold text-rose-600">{r.incorrect}</td>
                  <td className="px-3 py-3 text-right text-slate-500">{r.unattempted}</td>
                  <td className="px-3 py-3 text-right font-bold text-ink">
                    {r.score} <span className="font-normal text-slate-400">/ {r.maxMarks}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">{formatCountdown(r.timeSec)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function ScorecardPage() {
  const { attemptId } = useParams()
  const { data, isLoading, error, refetch } = useScorecard(attemptId)

  if (isLoading) return <PageLoader label="Loading your scorecard…" />
  if (error) return <LoadError error={error} onRetry={refetch} className="my-12" />
  if (!data) return null

  if (!data.released) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center shadow-xs">
          <Lock className="mx-auto size-10 text-amber-600" />
          <h1 className="mt-4 text-xl font-bold text-ink">{data.test?.title ?? 'Examination Submitted'}</h1>
          <p className="mt-2 text-sm text-slate-700">{data.message}</p>
          {data.releaseAt && (
            <p className="mt-2 text-xs font-medium text-amber-800">
              Scheduled release: {new Date(data.releaseAt).toLocaleString()}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/student" className="rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">
              Go to My Dashboard
            </Link>
            <button type="button" onClick={() => refetch()} className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Refresh Status
            </button>
          </div>
        </div>
      </div>
    )
  }

  const s = data.summary ?? {}
  const totalQ = Number(s.totalQuestions ?? 0)
  const avgTimeSec = totalQ > 0 ? Math.round(Number(s.totalTimeSec ?? 0) / totalQ) : 0

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 print:py-2">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-700">
            {data.test?.exam?.name && <span>{data.test.exam.name}</span>}
            <span>•</span>
            <span>Scorecard</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-ink">{data.test?.title}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Candidate: <span className="font-semibold text-slate-700">{data.candidateName}</span>
            {data.submittedAt && ` • Submitted ${new Date(data.submittedAt).toLocaleString()}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          {data.solutionsAvailable && (
            <Link
              to={`/results/${attemptId}/solutions`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
            >
              <BookOpenCheck className="size-4" />
              View Solutions
            </Link>
          )}
          <Link
            to={`/results/${attemptId}/analytics`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BarChart3 className="size-4" />
            Analytics & Leaderboard
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <Printer className="size-4" />
            Print
          </button>
        </div>
      </div>

      {data.status === 'EVALUATING' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          Provisional Scorecard: Objective sections are evaluated. Your descriptive response ({s.pendingManual ?? 1} question) is pending manual review.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Score"
          value={`${s.score ?? 0} / ${s.maxScore ?? 0}`}
          sub={`${s.percentage ?? 0}% overall`}
          icon={Award}
          tone="primary"
        />
        <StatCard
          label="All-India Rank"
          value={s.rank != null ? `#${s.rank}` : '—'}
          sub={s.percentile != null ? `${s.percentile}%ile (${s.totalCandidates ?? 1} candidates)` : 'Ranking disabled'}
          icon={Trophy}
          tone="amber"
        />
        <StatCard
          label="Accuracy"
          value={`${s.accuracy ?? 0}%`}
          sub={`${s.attempted ?? 0} of ${totalQ} attempted`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Time Taken"
          value={formatCountdown(s.totalTimeSec ?? 0)}
          sub={`Avg ${avgTimeSec}s per question`}
          icon={Clock}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-emerald-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="size-4" /> Correct
          </div>
          <div className="mt-1 text-xl font-bold text-ink">{s.correct ?? 0}</div>
          <div className="text-xs text-emerald-700">+{s.positiveMarks ?? 0} marks</div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-700">
            <XCircle className="size-4" /> Incorrect
          </div>
          <div className="mt-1 text-xl font-bold text-ink">{s.incorrect ?? 0}</div>
          <div className="text-xs text-rose-700">-{s.negativeMarks ?? 0} marks</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <MinusCircle className="size-4" /> Unattempted
          </div>
          <div className="mt-1 text-xl font-bold text-ink">{s.unattempted ?? 0}</div>
          <div className="text-xs text-slate-500">0 marks</div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-white p-4">
          <div className="text-xs font-semibold text-indigo-700">Partial Credit</div>
          <div className="mt-1 text-xl font-bold text-ink">{s.partial ?? 0}</div>
          <div className="text-xs text-slate-500">MCQ-Multi partial</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-600">
            {s.avgTypingWpm != null ? 'Essay Typing Speed' : 'Submission Mode'}
          </div>
          <div className="mt-1 text-base font-bold text-ink">
            {s.avgTypingWpm != null ? `${s.avgTypingWpm} WPM` : s.submittedMode ?? 'SUBMITTED'}
          </div>
          <div className="text-xs text-slate-500">
            {s.avgTypingWpm != null
              ? `${s.typingStats?.[0]?.wordCount ?? 0} words · ${s.submittedMode ?? 'SUBMITTED'}`
              : `Raw: ${s.rawScore ?? s.score ?? 0}`}
          </div>
        </div>
      </div>

      <BreakdownTable title="Section-Wise Performance" rows={data.sections} />
      <BreakdownTable title="Subject-Wise Performance" rows={data.subjects} />
    </div>
  )
}
