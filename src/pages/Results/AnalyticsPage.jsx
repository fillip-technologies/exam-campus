import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Award, Clock, Flame, TrendingDown, Trophy } from 'lucide-react'
import { useAttemptAnalytics, useLeaderboard } from '@/api/results'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import { formatCountdown } from '@/pages/CBT/hooks/useServerTimer'

export default function AnalyticsPage() {
  const { attemptId } = useParams()
  const { data, isLoading, error, refetch } = useAttemptAnalytics(attemptId)
  const testId = data?.scorecard?.test?.id
  const lb = useLeaderboard(testId)

  if (isLoading) return <PageLoader label="Crunching performance analytics…" />
  if (error) return <LoadError error={error} onRetry={refetch} className="my-12" />
  if (!data) return null

  if (data.released === false) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <p className="text-sm text-slate-600">{data.message}</p>
        <Link to={`/results/${attemptId}`} className="mt-4 inline-block text-sm font-semibold text-primary-700 hover:underline">
          Back to Scorecard
        </Link>
      </div>
    )
  }

  const sc = data.scorecard
  const myScore = sc?.summary?.score ?? 0
  const maxScore = sc?.summary?.maxScore ?? 100
  const peerAvg = data.peerComparison?.peerAverageScore ?? 0
  const topper = data.peerComparison?.topperScore ?? 0
  const barPct = (v) => (maxScore > 0 ? Math.max(0, Math.min(100, Math.round((v / maxScore) * 100))) : 0)

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <Link to={`/results/${attemptId}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 hover:underline">
            <ArrowLeft className="size-3.5" /> Back to Scorecard
          </Link>
          <h1 className="mt-1 text-xl font-bold text-ink">{sc?.test?.title} — Analytics & Leaderboard</h1>
        </div>
        {sc?.solutionsAvailable && (
          <Link to={`/results/${attemptId}/solutions`} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">
            Review Solutions
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Award className="size-4 text-primary-600" /> Score vs Peers
          </div>
          <div className="mt-4 space-y-4 text-sm">
            {[
              { label: 'Your Score', value: myScore, color: 'bg-primary-600' },
              { label: 'Peer Average', value: peerAvg, color: 'bg-slate-400' },
              { label: 'Topper Score', value: topper, color: 'bg-emerald-600' },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-600">
                  <span>{row.label}</span>
                  <span className="font-mono text-ink">
                    {row.value} / {maxScore}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${row.color}`} style={{ width: `${barPct(row.value)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <Clock className="size-4 text-primary-600" /> Time Speedometer
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="text-xs font-semibold text-emerald-800">Avg Time on Correct</div>
              <div className="mt-1 text-2xl font-bold text-emerald-950">{data.timeAnalysis?.avgCorrectSec ?? 0}s</div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="text-xs font-semibold text-rose-800">Avg Time on Incorrect</div>
              <div className="mt-1 text-2xl font-bold text-rose-950">{data.timeAnalysis?.avgIncorrectSec ?? 0}s</div>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <Flame className="size-3.5" /> Strong Topics
              </div>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {(data.strongTopics ?? []).slice(0, 4).map((t) => (
                  <li key={t.topic} className="flex justify-between">
                    <span className="truncate pr-2">{t.topic}</span>
                    <span className="font-semibold text-emerald-700">{t.accuracy}%</span>
                  </li>
                ))}
                {!data.strongTopics?.length && <li className="text-slate-400">Keep practicing to build strong areas.</li>}
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                <TrendingDown className="size-3.5" /> Focus Areas
              </div>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {(data.weakTopics ?? []).slice(0, 4).map((t) => (
                  <li key={t.topic} className="flex justify-between">
                    <span className="truncate pr-2">{t.topic}</span>
                    <span className="font-semibold text-rose-700">{t.accuracy}%</span>
                  </li>
                ))}
                {!data.weakTopics?.length && <li className="text-slate-400">No weak topics detected yet.</li>}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {data.topics?.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-ink">Topic-Wise Accuracy & Time</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Topic</th>
                  <th className="px-3 py-3">Subject</th>
                  <th className="px-3 py-3 text-right">Correct</th>
                  <th className="px-3 py-3 text-right">Incorrect</th>
                  <th className="px-3 py-3 text-right">Accuracy</th>
                  <th className="px-4 py-3 text-right">Time Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.topics.map((t) => (
                  <tr key={`${t.subject}-${t.topic}`}>
                    <td className="px-4 py-3 font-medium text-ink">{t.topic}</td>
                    <td className="px-3 py-3 text-slate-500">{t.subject}</td>
                    <td className="px-3 py-3 text-right font-semibold text-emerald-700">{t.correct}</td>
                    <td className="px-3 py-3 text-right font-semibold text-rose-600">{t.incorrect}</td>
                    <td className="px-3 py-3 text-right font-bold">{t.accuracy}%</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">{formatCountdown(t.timeSec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {lb.data?.enabled && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <Trophy className="size-4 text-amber-600" /> Comparable Version Leaderboard
            </div>
            <span className="text-xs font-semibold text-slate-500">{lb.data.totalCandidates} ranked candidates</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-3 py-3">Candidate</th>
                  <th className="px-3 py-3 text-right">Score</th>
                  <th className="px-3 py-3 text-right">Accuracy</th>
                  <th className="px-3 py-3 text-right">Percentile</th>
                  <th className="px-4 py-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lb.data.entries.map((e) => (
                  <tr key={`${e.rank}-${e.candidateName}`} className={e.isMe ? 'bg-primary-50/70 font-semibold' : ''}>
                    <td className="px-4 py-3 font-bold text-ink">#{e.rank}</td>
                    <td className="px-3 py-3">{e.candidateName}</td>
                    <td className="px-3 py-3 text-right font-bold text-primary-700">{e.score}</td>
                    <td className="px-3 py-3 text-right">{e.accuracy}%</td>
                    <td className="px-3 py-3 text-right">{e.percentile}%ile</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">{formatCountdown(e.totalTimeSec)}</td>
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
