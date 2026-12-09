import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Copy, Download, Eye, Plus, Search, Send, Trash2, Upload } from 'lucide-react'
import QuestionPreviewCard from '@/components/cbt/QuestionPreviewCard'
import ContentBlockRenderer from '@/components/cbt/ContentBlockRenderer'
import { useOptions } from '../../api'
import { qbApi, useQbMutation, useQuestionsList, useTaxonomyTree } from '../../api/questionBank'
import { Badge, Button, Card, Empty, ErrorBox, Modal, PageHeader, Spinner, StatusBadge, inputCls, useConfirm, useToast } from '../../ui'

const TYPES = ['MCQ_SINGLE', 'MCQ_MULTI', 'NUMERIC', 'FILL_BLANK', 'TRUE_FALSE', 'ASSERTION_REASON', 'MATCHING', 'DESCRIPTIVE']
const STATUSES = ['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED']

const statusTone = (s) => (s === 'PUBLISHED' || s === 'APPROVED' ? 'PUBLISHED' : s === 'ARCHIVED' ? 'ARCHIVED' : s === 'REVIEW' ? 'COMING_SOON' : 'DRAFT')

export default function QuestionListPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [filters, setFilters] = useState({ q: '', examId: '', subjectId: '', chapterId: '', topicId: '', type: '', status: '', difficulty: '', page: 1, pageSize: 25 })
  const [previewRow, setPreviewRow] = useState(null)

  const exams = useOptions('exams')
  const tree = useTaxonomyTree()
  const list = useQuestionsList(filters)

  const subjects = tree.data?.items ?? []
  const chapters = subjects.find((s) => s.id === filters.subjectId)?.chapters ?? []
  const topics = chapters.find((c) => c.id === filters.chapterId)?.topics ?? []

  const duplicate = useQbMutation((id) => qbApi.duplicateQuestion(id), {
    onSuccess: (copy) => {
      toast('Question duplicated')
      navigate(`/admin/questions/${copy.id}`)
    },
  })
  const setStatus = useQbMutation(({ id, status }) => qbApi.setQuestionStatus(id, status), {
    onSuccess: (_, v) => toast(`Marked as ${v.status}`),
    onError: (err) => toast(err?.message ?? 'Cannot change status', 'error'),
  })
  const remove = useQbMutation((id) => qbApi.deleteQuestion(id), { onSuccess: () => toast('Question deleted') })

  const onDelete = async (row) => {
    const ok = await confirm({ title: 'Delete question?', message: 'A revision snapshot will be saved in history before removal.', confirmLabel: 'Delete', danger: true })
    if (ok) remove.mutate(row.id)
  }

  const totalPages = Math.max(1, Math.ceil((list.data?.total ?? 0) / filters.pageSize))

  return (
    <div className="space-y-5">
      <PageHeader
        title="Centralized Question Bank"
        subtitle="Multi-exam, bilingual (English + Hindi Unicode), visual Math & JPG/PNG questions."
        actions={
          <>
            <Button icon={Download} onClick={() => qbApi.exportQuestions('xlsx')}>
              Export Excel
            </Button>
            <Button icon={Upload} onClick={() => navigate('/admin/questions/import')}>
              Bulk Import
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => navigate('/admin/questions/new')}>
              Add Question
            </Button>
          </>
        }
      />

      <Card bodyClass="p-4 space-y-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <input
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value, page: 1 }))}
              placeholder="Search code, source, shift…"
              className={`${inputCls} pl-9`}
            />
          </div>
          <select value={filters.examId} onChange={(e) => setFilters((f) => ({ ...f, examId: e.target.value, page: 1 }))} className={inputCls}>
            <option value="">All exams</option>
            {(exams.data ?? []).map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
          <select value={filters.type} onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value, page: 1 }))} className={inputCls}>
            <option value="">All question types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>
          <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))} className={inputCls}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <select value={filters.subjectId} onChange={(e) => setFilters((f) => ({ ...f, subjectId: e.target.value, chapterId: '', topicId: '', page: 1 }))} className={inputCls}>
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select value={filters.chapterId} disabled={!filters.subjectId} onChange={(e) => setFilters((f) => ({ ...f, chapterId: e.target.value, topicId: '', page: 1 }))} className={inputCls}>
            <option value="">All chapters</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select value={filters.topicId} disabled={!filters.chapterId} onChange={(e) => setFilters((f) => ({ ...f, topicId: e.target.value, page: 1 }))} className={inputCls}>
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {list.isPending ? (
        <Spinner />
      ) : list.isError ? (
        <ErrorBox error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <Empty>No questions match these filters. Add a question or run bulk import.</Empty>
      ) : (
        <Card bodyClass="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Question</th>
                  <th className="px-3 py-3">Taxonomy</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data.items.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="max-w-md px-4 py-3">
                      <Link to={`/admin/questions/${q.id}`} className="block font-medium text-ink hover:text-primary-700">
                        <div className="line-clamp-2">
                          <ContentBlockRenderer content={q.body} language="en" inline />
                        </div>
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-slate-400">
                        {q.code && <span>#{q.code}</span>}
                        {q.examMaps?.map((m) => (
                          <Badge key={m.examId} tone="IN_PROGRESS">
                            {m.exam.name}
                          </Badge>
                        ))}
                        {q.previousYear && <span>PYQ {q.previousYear}</span>}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      <div>{q.subjectRef?.name ?? q.subject ?? '—'}</div>
                      <div className="text-slate-400">{[q.chapterRef?.name, q.topicRef?.name ?? q.topic].filter(Boolean).join(' › ')}</div>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-slate-700">{q.type.replace('_', ' ')}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={statusTone(q.status)} />
                      <span className="ml-1 text-xs text-slate-500">{q.status}</span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" title="CBT Preview" aria-label="Preview" onClick={() => setPreviewRow(q)}>
                          <Eye className="size-4" />
                        </Button>
                        {q.status !== 'APPROVED' && q.status !== 'PUBLISHED' && (
                          <Button size="icon" variant="ghost" title="Approve" aria-label="Approve" onClick={() => setStatus.mutate({ id: q.id, status: 'APPROVED' })}>
                            <CheckCircle2 className="size-4 text-emerald-600" />
                          </Button>
                        )}
                        {q.status !== 'PUBLISHED' && (
                          <Button size="icon" variant="ghost" title="Publish" aria-label="Publish" onClick={() => setStatus.mutate({ id: q.id, status: 'PUBLISHED' })}>
                            <Send className="size-4 text-primary-600" />
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" title="Duplicate" aria-label="Duplicate" onClick={() => duplicate.mutate(q.id)}>
                          <Copy className="size-4" />
                        </Button>
                        <Button size="icon" variant="dangerGhost" title="Delete" aria-label="Delete" onClick={() => onDelete(q)}>
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            <span>
              Total: <strong>{list.data.total}</strong> questions (Page {filters.page} of {totalPages})
            </span>
            <div className="flex gap-2">
              <Button size="sm" disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
                Previous
              </Button>
              <Button size="sm" disabled={filters.page >= totalPages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {previewRow && (
        <Modal title="CBT Question Preview" size="lg" onClose={() => setPreviewRow(null)}>
          <QuestionPreviewCard question={previewRow} showSolutionDefault />
        </Modal>
      )}
    </div>
  )
}
