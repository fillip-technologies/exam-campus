import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Award, Bell, CheckCircle2, Download, Send, XCircle } from 'lucide-react'
import { api, download } from '@/api/client'
import { Badge, Button, Card, ErrorBox, inputCls, PageHeader, Spinner, useToast } from '../../ui'

export default function ReportsPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const [tab, setTab] = useState('tests')
  const [notif, setNotif] = useState({ audience: 'ALL_STUDENTS', title: '', body: '', linkUrl: '/student/tests' })

  const report = useQuery({ queryKey: ['admin', 'reports', 'cbt'], queryFn: () => api('/admin/reports/cbt') })

  const computeRanks = useMutation({
    mutationFn: (testId) => api(`/admin/tests/${testId}/compute-ranks`, { method: 'POST', body: {} }),
    onSuccess: (res) => {
      toast(`Updated ranks & percentiles for ${res.rankedCount} candidates`)
      qc.invalidateQueries({ queryKey: ['admin', 'reports', 'cbt'] })
    },
  })

  const updateReport = useMutation({
    mutationFn: ({ id, status }) => api(`/admin/reports/question-reports/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => {
      toast('Report status updated')
      qc.invalidateQueries({ queryKey: ['admin', 'reports', 'cbt'] })
    },
  })

  const sendBroadcast = useMutation({
    mutationFn: () => api('/admin/notifications/broadcast', { method: 'POST', body: notif }),
    onSuccess: (res) => {
      toast(`Broadcast sent to ${res.sentCount} students`)
      setNotif((n) => ({ ...n, title: '', body: '' }))
    },
  })

  if (report.isPending) return <Spinner />
  if (report.isError) return <ErrorBox error={report.error} />

  const d = report.data ?? {}
  const k = d.kpis ?? {}

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advanced CBT Reports & Broadcasts"
        subtitle="Test analytics, scheduled window monitoring, rank calculation, question error moderation, and notifications."
        actions={
          <Button icon={Download} onClick={() => download('/admin/reports/cbt/export', 'cbt-test-reports.csv')}>
            Export Test CSV
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total CBT Attempts', val: k.totalAttempts ?? 0, sub: `${k.completedAttempts ?? 0} evaluated` },
          { label: 'Active Enrollments', val: k.activeEnrollments ?? 0, sub: `${k.paidOrders ?? 0} paid orders` },
          { label: 'Revenue Collected', val: `₹${Math.round((k.totalRevenuePaise ?? 0) / 100).toLocaleString()}`, sub: 'All verified orders' },
          { label: 'Moderation Queues', val: (k.pendingManual ?? 0) + (k.openReports ?? 0), sub: `${k.pendingManual ?? 0} manual · ${k.openReports ?? 0} Q-reports` },
        ].map((card) => (
          <Card key={card.label}>
            <div className="text-xs font-semibold uppercase text-slate-500">{card.label}</div>
            <div className="mt-1 text-2xl font-extrabold text-ink">{card.val}</div>
            <div className="mt-0.5 text-xs text-slate-500">{card.sub}</div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { id: 'tests', label: 'Tests & Scheduled Windows' },
          { id: 'qreports', label: `Question Error Reports (${d.questionReports?.length ?? 0})` },
          { id: 'typing', label: 'Recent Typing Results' },
          { id: 'notify', label: 'Send Notification Broadcast' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2 text-sm font-semibold ${
              tab === t.id ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'tests' && (
        <Card bodyClass="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Test</th>
                  <th className="px-3 py-3">Schedule Window</th>
                  <th className="px-3 py-3 text-right">Attempts</th>
                  <th className="px-3 py-3 text-right">Avg / Top Score</th>
                  <th className="px-4 py-3 text-right">Ranking</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(d.tests ?? []).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{t.title}</div>
                      <div className="text-xs text-slate-500">
                        {t.examName ?? t.seriesTitle ?? t.kind} · {t.questionCount} Qs · {t.totalMarks} Marks
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={t.scheduleState === 'UPCOMING' ? 'amber' : t.scheduleState === 'ENDED' ? 'red' : 'green'}>
                        {t.scheduleState.replace('_', ' ')}
                      </Badge>
                      {t.availableFrom && <div className="mt-1 text-xs text-slate-500">From: {new Date(t.availableFrom).toLocaleString()}</div>}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold">{t.attemptCount}</td>
                    <td className="px-3 py-3 text-right font-mono text-xs">
                      Avg <strong>{t.avgScore}</strong> / Top <strong>{t.topScore}</strong>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" icon={Award} busy={computeRanks.isPending && computeRanks.variables === t.id} onClick={() => computeRanks.mutate(t.id)}>
                        Compute Ranks
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'qreports' && (
        <Card bodyClass="p-0">
          <div className="divide-y divide-slate-100">
            {(d.questionReports ?? []).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <Badge tone={r.status === 'OPEN' ? 'red' : r.status === 'RESOLVED' ? 'green' : 'slate'}>{r.status}</Badge>
                    <span className="font-semibold text-ink">{r.reason}</span>
                    {r.question?.subjectRef?.name && <span className="text-slate-500">• {r.question.subjectRef.name}</span>}
                  </div>
                  {r.details && <p className="mt-1 text-sm text-slate-700">{r.details}</p>}
                  <p className="mt-0.5 text-xs text-slate-500">
                    Reported by {r.user?.name} · Q-ID: <code className="font-mono">{r.questionId}</code>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" icon={CheckCircle2} onClick={() => updateReport.mutate({ id: r.id, status: 'RESOLVED' })}>
                    Resolve
                  </Button>
                  <Button size="sm" icon={XCircle} onClick={() => updateReport.mutate({ id: r.id, status: 'DISMISSED' })}>
                    Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'typing' && (
        <Card bodyClass="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-3 py-3">Passage</th>
                  <th className="px-3 py-3">Layout</th>
                  <th className="px-3 py-3 text-right">Net / Gross WPM</th>
                  <th className="px-3 py-3 text-right">Accuracy</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(d.typingAttempts ?? []).map((ta) => (
                  <tr key={ta.id}>
                    <td className="px-4 py-3 font-semibold text-ink">{ta.userName}</td>
                    <td className="px-3 py-3">{ta.passageTitle}</td>
                    <td className="px-3 py-3 text-xs">{ta.language.toUpperCase()} · {ta.keyboardLayout}</td>
                    <td className="px-3 py-3 text-right font-mono font-bold">
                      {ta.netWpm} / {ta.grossWpm}
                    </td>
                    <td className="px-3 py-3 text-right">{ta.accuracy}%</td>
                    <td className="px-4 py-3">
                      <Badge tone={ta.qualified ? 'green' : 'red'}>{ta.qualified ? 'Qualified' : 'Fail'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'notify' && (
        <Card>
          <div className="max-w-xl space-y-3 text-sm">
            <div className="flex items-center gap-2 font-bold text-ink">
              <Bell className="size-4 text-primary-600" /> Broadcast Student Notification
            </div>
            <label className="block">
              <span className="mb-1 block font-semibold text-ink">Title</span>
              <input value={notif.title} onChange={(e) => setNotif((n) => ({ ...n, title: e.target.value }))} placeholder="New SSC CGL Scheduled All-India Live Mock!" className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-ink">Message</span>
              <textarea rows={3} value={notif.body} onChange={(e) => setNotif((n) => ({ ...n, body: e.target.value }))} placeholder="Attempt window opens Sunday 10:00 AM…" className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold text-ink">Target Link URL</span>
              <input value={notif.linkUrl} onChange={(e) => setNotif((n) => ({ ...n, linkUrl: e.target.value }))} className={inputCls} />
            </label>
            <Button variant="primary" icon={Send} busy={sendBroadcast.isPending} disabled={!notif.title.trim() || !notif.body.trim()} onClick={() => sendBroadcast.mutate()}>
              Send to Active Students
            </Button>
            {sendBroadcast.error && <ErrorBox error={sendBroadcast.error} />}
          </div>
        </Card>
      )}
    </div>
  )
}
