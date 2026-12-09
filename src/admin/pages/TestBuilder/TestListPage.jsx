import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, Plus, Search, Send, Trash2 } from 'lucide-react'
import { useOptions } from '../../api'
import { tbApi, useTbMutation, useTestsList } from '../../api/testBuilder'
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Spinner, StatusBadge, inputCls, useConfirm, useToast } from '../../ui'

const KINDS = ['FULL_LENGTH', 'SECTIONAL', 'SUBJECT', 'CHAPTER', 'TOPIC', 'PYQ', 'MINI_MOCK', 'DAILY_PRACTICE', 'WEEKLY', 'FREE', 'CUSTOM', 'TYPING']

export default function TestListPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [filters, setFilters] = useState({ q: '', seriesId: '', examId: '', kind: '', status: '', page: 1, pageSize: 50 })

  const series = useOptions('series')
  const exams = useOptions('exams')
  const list = useTestsList(filters)

  const duplicate = useTbMutation((id) => tbApi.duplicateTest(id), {
    onSuccess: (copy) => {
      toast('Test duplicated')
      navigate(`/admin/tests/${copy.id}`)
    },
  })
  const publish = useTbMutation((id) => tbApi.publishTest(id), {
    onSuccess: () => toast('Test published'),
    onError: (err) => toast(err?.message ?? 'Fix test issues before publishing', 'error'),
  })
  const remove = useTbMutation((id) => tbApi.deleteTest(id), {
    onSuccess: () => toast('Deleted'),
    onError: (err) => toast(err?.message ?? 'Cannot delete', 'error'),
  })

  const onDelete = async (t) => {
    const ok = await confirm({ title: 'Delete test?', message: `Remove "${t.title}"? Tests with attempts must be archived instead.`, confirmLabel: 'Delete', danger: true })
    if (ok) remove.mutate(t.id)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tests & Exam Papers"
        subtitle="Build mock, sectional, topic, PYQ & free tests linked to Test Series and Free Tests."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => navigate('/admin/tests/new')}>
            New Test Paper
          </Button>
        }
      />

      <Card bodyClass="p-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
          <input value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value, page: 1 }))} placeholder="Search title…" className={`${inputCls} pl-9`} />
        </div>
        <select value={filters.seriesId} onChange={(e) => setFilters((f) => ({ ...f, seriesId: e.target.value, page: 1 }))} className={inputCls}>
          <option value="">All test series</option>
          {(series.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <select value={filters.examId} onChange={(e) => setFilters((f) => ({ ...f, examId: e.target.value, page: 1 }))} className={inputCls}>
          <option value="">All exams</option>
          {(exams.data ?? []).map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
        <select value={filters.kind} onChange={(e) => setFilters((f) => ({ ...f, kind: e.target.value, page: 1 }))} className={inputCls}>
          <option value="">All types</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {k.replace('_', ' ')}
            </option>
          ))}
        </select>
        <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))} className={inputCls}>
          <option value="">All statuses</option>
          {['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Card>

      {list.isPending ? (
        <Spinner />
      ) : list.isError ? (
        <ErrorBox error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <Empty>No tests found. Create one above.</Empty>
      ) : (
        <Card bodyClass="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-3 py-3">Series / Exam</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Specs</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.data.items.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-ink">
                    <Link to={`/admin/tests/${t.id}`} className="hover:text-primary-700 hover:underline">
                      {t.title}
                    </Link>
                    {t.isFree && (
                      <span className="ml-2">
                        <Badge tone="PUBLISHED">Free</Badge>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600">{t.series?.title ?? t.exam?.name ?? 'Standalone'}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">{t.kind.replace('_', ' ')}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">
                    {t._count?.questions ?? 0} Qs · {t.totalMarks} marks · {t.durationMinutes}m · {t._count?.attempts ?? 0} attempts
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1">
                      {t.status !== 'PUBLISHED' && (
                        <Button size="icon" variant="ghost" title="Publish" onClick={() => publish.mutate(t.id)} aria-label="Publish">
                          <Send className="size-4 text-primary-600" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" title="Duplicate" onClick={() => duplicate.mutate(t.id)} aria-label="Duplicate">
                        <Copy className="size-4" />
                      </Button>
                      <Button size="icon" variant="dangerGhost" title="Delete" onClick={() => onDelete(t)} aria-label="Delete">
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
