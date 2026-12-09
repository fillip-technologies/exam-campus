import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Copy, ExternalLink, Plus, Send, Archive } from 'lucide-react'
import { tbApi, useTbMutation, useTestsList } from '../../api/testBuilder'
import { Badge, Button, Empty, ErrorBox, Spinner, StatusBadge, inputCls, useToast } from '../../ui'

const TEST_KINDS = ['FULL_LENGTH', 'SECTIONAL', 'SUBJECT', 'CHAPTER', 'TOPIC', 'PYQ', 'MINI_MOCK', 'DAILY_PRACTICE', 'WEEKLY', 'FREE', 'CUSTOM', 'TYPING']

/**
 * Embedded inside the existing TestSeries edit page ("Tests" tab).
 * Lets admins add, reorder, duplicate, publish/archive, and configure tests for a series.
 */
export default function SeriesTestsPanel({ seriesId, series }) {
  const navigate = useNavigate()
  const toast = useToast()
  const list = useTestsList({ seriesId, pageSize: 200 })
  const [quickTitle, setQuickTitle] = useState('')
  const [quickKind, setQuickKind] = useState('FULL_LENGTH')

  const create = useTbMutation(
    () =>
      tbApi.createTest({
        seriesId,
        examId: series?.examId ?? null,
        title: quickTitle.trim(),
        kind: quickKind,
        language: series?.languages?.length ? series.languages : ['en', 'hi'],
        durationMinutes: 60,
        totalMarks: 100,
        attemptLimit: series?.defaultAttemptLimit ?? null,
        resultPolicy: series?.defaultResultPolicy ?? 'IMMEDIATE',
        solutionPolicy: series?.defaultSolutionPolicy ?? 'IMMEDIATE',
      }),
    {
      onSuccess: (created) => {
        toast('Test added to series')
        setQuickTitle('')
        navigate(`/admin/tests/${created.id}?back=${encodeURIComponent(`/admin/r/series/${seriesId}?tab=tests`)}`)
      },
      onError: (err) => toast(err?.message ?? 'Could not create test', 'error'),
    },
  )

  const duplicate = useTbMutation((id) => tbApi.duplicateTest(id), { onSuccess: () => toast('Test duplicated') })
  const reorder = useTbMutation((ids) => tbApi.reorderTests(ids), { onSuccess: () => toast('Order updated') })
  const publish = useTbMutation((id) => tbApi.publishTest(id), {
    onSuccess: () => toast('Test published & version frozen'),
    onError: (err) => toast(err?.message ?? 'Fix test validation errors before publishing', 'error'),
  })
  const archive = useTbMutation((id) => tbApi.archiveTest(id), { onSuccess: () => toast('Test archived') })

  const items = list.data?.items ?? []

  const move = (idx, delta) => {
    const next = [...items]
    ;[next[idx], next[idx + delta]] = [next[idx + delta], next[idx]]
    reorder.mutate(next.map((t) => t.id))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
        <div className="min-w-56 flex-1">
          <label className="mb-1 block text-xs font-semibold text-ink">Add Test to this Series</label>
          <input value={quickTitle} onChange={(e) => setQuickTitle(e.target.value)} placeholder="e.g. SSC CGL Tier-1 Full Mock #1" className={inputCls} />
        </div>
        <div className="w-44">
          <label className="mb-1 block text-xs font-semibold text-ink">Type</label>
          <select value={quickKind} onChange={(e) => setQuickKind(e.target.value)} className={inputCls}>
            {TEST_KINDS.map((k) => (
              <option key={k} value={k}>
                {k.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
        <Button variant="primary" icon={Plus} busy={create.isPending} disabled={!quickTitle.trim()} onClick={() => create.mutate()}>
          Create & Build
        </Button>
      </div>

      {list.isPending ? (
        <Spinner />
      ) : list.isError ? (
        <ErrorBox error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <Empty>No tests in this Test Series yet. Create one above.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Test</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Qs / Marks / Time</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((t, idx) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-semibold text-ink">
                    <Link to={`/admin/tests/${t.id}?back=${encodeURIComponent(`/admin/r/series/${seriesId}?tab=tests`)}`} className="hover:text-primary-700 hover:underline">
                      {t.title}
                    </Link>
                    {t.isFree && (
                      <span className="ml-2">
                        <Badge tone="PUBLISHED">Free sample</Badge>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">{t.kind.replace('_', ' ')}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">
                    {t._count?.questions ?? 0} Qs · {t.totalMarks} marks · {t.durationMinutes} min
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Move up">
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} aria-label="Move down">
                        <ArrowDown className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" title="Duplicate" onClick={() => duplicate.mutate(t.id)} aria-label="Duplicate">
                        <Copy className="size-3.5" />
                      </Button>
                      {t.status !== 'PUBLISHED' && (
                        <Button size="icon" variant="ghost" title="Publish" onClick={() => publish.mutate(t.id)} aria-label="Publish">
                          <Send className="size-3.5 text-primary-600" />
                        </Button>
                      )}
                      {t.status !== 'ARCHIVED' && (
                        <Button size="icon" variant="ghost" title="Archive" onClick={() => archive.mutate(t.id)} aria-label="Archive">
                          <Archive className="size-3.5 text-slate-500" />
                        </Button>
                      )}
                      <Link
                        to={`/admin/tests/${t.id}?back=${encodeURIComponent(`/admin/r/series/${seriesId}?tab=tests`)}`}
                        className="inline-flex size-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
                        title="Open Test Builder"
                      >
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
