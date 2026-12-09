import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ClipboardCheck } from 'lucide-react'
import { api, qs } from '@/api/client'
import ContentBlockRenderer from '@/components/cbt/ContentBlockRenderer'
import { Badge, Button, Card, Empty, ErrorBox, formatDateTime, inputCls, Modal, PageHeader, Spinner, useToast } from '../../ui'

function GradeModal({ item, onClose, onSaved }) {
  const [marks, setMarks] = useState(item?.marksAwarded ?? 0)
  const [remarks, setRemarks] = useState(item?.remarks ?? '')

  const grade = useMutation({
    mutationFn: () =>
      api(`/admin/evaluations/${item.attemptId}/${item.questionId}`, {
        method: 'POST',
        body: { marksAwarded: Number(marks), remarks: remarks.trim() || undefined },
      }),
    onSuccess: (res) => {
      onSaved(res)
      onClose()
    },
  })

  if (!item) return null

  return (
    <Modal
      title={`Evaluate Descriptive Answer (Max ${item.maxMarks} Marks)`}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon={CheckCircle2} busy={grade.isPending} onClick={() => grade.mutate()}>
            Save Marks & Recalculate
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs font-bold uppercase text-slate-500">
            {item.test?.title} · Candidate: {item.candidate?.name}
          </div>
          <div className="mt-2">
            <ContentBlockRenderer content={item.question?.body} language="bilingual" />
          </div>
        </div>

        {item.question?.rubric && (
          <div className="rounded-lg border border-primary-200 bg-primary-50/50 p-3 text-xs">
            <div className="font-bold uppercase text-primary-800">Evaluation Rubric</div>
            <pre className="mt-1 whitespace-pre-wrap font-sans text-slate-700">{JSON.stringify(item.question.rubric, null, 2)}</pre>
          </div>
        )}

        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase text-slate-500">
            <span>Candidate Response</span>
            {item.responseText && typeof item.responseText === 'object' && item.responseText.wpm != null && (
              <span className="rounded bg-primary-50 px-2 py-0.5 text-primary-800">
                Speed: {item.responseText.wpm} WPM · {item.responseText.wordCount ?? 0} words
              </span>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-300 bg-white p-3 leading-relaxed text-ink">
            {typeof item.responseText === 'string' && item.responseText
              ? item.responseText
              : item.responseText && typeof item.responseText === 'object' && 'text' in item.responseText
                ? item.responseText.text
                : JSON.stringify(item.responseText)}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink">Marks Awarded (0 – {item.maxMarks})</span>
            <input
              type="number"
              step="0.25"
              min={0}
              max={item.maxMarks}
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink">Evaluator Feedback / Remarks</span>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Strengths, structure, grammar or key omissions…"
              className={inputCls}
            />
          </label>
        </div>

        {grade.error && <ErrorBox error={grade.error} />}
      </div>
    </Modal>
  )
}

export default function ManualEvalPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const [status, setStatus] = useState('PENDING')
  const [selected, setSelected] = useState(null)

  const list = useQuery({
    queryKey: ['admin', 'evaluations', status],
    queryFn: () => api(`/admin/evaluations/pending${qs({ status })}`),
  })

  return (
    <div>
      <PageHeader
        title="Manual Descriptive Evaluations"
        subtitle="Review descriptive answers against rubrics, assign partial marks, and notify candidates on completion."
      />

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3">
          <div className="flex flex-wrap gap-1.5">
            {['PENDING', 'IN_REVIEW', 'EVALUATED', 'RE_EVALUATED', 'ALL'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${status === st ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500">{list.data?.total ?? 0} submissions</span>
        </div>

        {list.isPending ? (
          <div className="p-8 text-center">
            <Spinner />
          </div>
        ) : list.isError ? (
          <ErrorBox error={list.error} />
        ) : !(list.data?.items?.length > 0) ? (
          <Empty title="No descriptive items in this queue" />
        ) : (
          <div className="divide-y divide-slate-100">
            {list.data.items.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-slate-50/70">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone={ev.status === 'PENDING' ? 'amber' : 'green'}>{ev.status}</Badge>
                    <span className="font-semibold text-primary-700">{ev.test?.title}</span>
                    {ev.question?.subjectRef?.name && <span className="text-slate-500">• {ev.question.subjectRef.name}</span>}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-ink">
                    Candidate: {ev.candidate?.name} ({ev.candidate?.email || ev.candidate?.mobile})
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Max Marks: {ev.maxMarks} · Awarded: {ev.marksAwarded ?? 'Pending'} · Submitted {ev.submittedAt ? formatDateTime(ev.submittedAt) : '—'}
                  </div>
                </div>
                <Button variant="primary" size="sm" icon={ClipboardCheck} onClick={() => setSelected(ev)}>
                  {ev.status === 'PENDING' ? 'Evaluate' : 'Re-evaluate'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <GradeModal
        item={selected}
        onClose={() => setSelected(null)}
        onSaved={(res) => {
          toast(`Saved! Updated attempt score: ${res.score}`)
          qc.invalidateQueries({ queryKey: ['admin', 'evaluations'] })
        }}
      />
    </div>
  )
}
