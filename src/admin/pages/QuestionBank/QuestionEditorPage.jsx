import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Copy, Eye, History, Plus, Save, Send, Trash2, Undo2 } from 'lucide-react'
import QuestionPreviewCard from '@/components/cbt/QuestionPreviewCard'
import { normalizeContent } from '@/components/cbt/ContentBlockRenderer'
import { useOptions } from '../../api'
import { qbApi, usePassages, useQbMutation, useQuestionDetail, useTaxonomyTree } from '../../api/questionBank'
import MultilingualBlocksEditor from '../../components/MultilingualBlocksEditor'
import { Button, Card, ErrorBox, Modal, PageHeader, Spinner, StatusBadge, inputCls, useToast } from '../../ui'

const TYPES = ['MCQ_SINGLE', 'MCQ_MULTI', 'NUMERIC', 'FILL_BLANK', 'TRUE_FALSE', 'ASSERTION_REASON', 'MATCHING', 'DESCRIPTIVE']
const EMPTY_CONTENT = { schemaVersion: 1, translations: { en: [], hi: [] }, commonBlocks: [] }

function makeBlankOption(idx) {
  return { code: String.fromCharCode(65 + idx), body: structuredClone(EMPTY_CONTENT), isCorrect: idx === 0, sort: idx }
}

function defaultForm() {
  return {
    code: '',
    type: 'MCQ_SINGLE',
    body: structuredClone(EMPTY_CONTENT),
    explanation: null,
    examIds: [],
    stageName: '',
    subjectId: '',
    chapterId: '',
    topicId: '',
    subtopicId: '',
    passageId: '',
    difficulty: 2,
    numericAnswer: '',
    numericMin: '',
    numericMax: '',
    numericTolerance: '0',
    acceptedAnswersText: '',
    caseSensitive: false,
    matchingPairs: [{ leftId: '1', rightId: 'A' }],
    wordLimit: '',
    charLimit: '',
    allowMathInput: false,
    allowAttachment: false,
    rubricNotes: '',
    defaultMarks: 1,
    defaultNegativeMarks: 0,
    source: '',
    previousYear: '',
    examDate: '',
    shift: '',
    tagsText: '',
    status: 'DRAFT',
    options: [0, 1, 2, 3].map(makeBlankOption),
  }
}

export default function QuestionEditorPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()
  const toast = useToast()

  const detail = useQuestionDetail(id)
  const tree = useTaxonomyTree()
  const exams = useOptions('exams')
  const passages = usePassages()

  const [form, setForm] = useState(defaultForm)
  const [duplicates, setDuplicates] = useState([])
  const [showPreview, setShowPreview] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showPassageModal, setShowPassageModal] = useState(false)
  const [passageDraft, setPassageDraft] = useState({ title: '', content: structuredClone(EMPTY_CONTENT) })

  const revisions = useQuery({
    queryKey: ['admin', 'questions', 'revisions', id],
    queryFn: () => qbApi.listQuestionRevisions(id),
    enabled: showHistory && !isNew,
  })
  const restoreRevision = useQbMutation((revId) => qbApi.restoreQuestionRevision(id, revId), {
    onSuccess: () => {
      toast('Revision restored')
      setShowHistory(false)
    },
  })
  const createPassage = useQbMutation((payload) => qbApi.createPassage(payload), {
    onSuccess: (created) => {
      toast('Passage created')
      setForm((f) => ({ ...f, passageId: created.id }))
      setShowPassageModal(false)
      setPassageDraft({ title: '', content: structuredClone(EMPTY_CONTENT) })
    },
  })

  useEffect(() => {
    if (isNew) {
      setForm(defaultForm())
      return
    }
    const q = detail.data
    if (!q) return
    setForm({
      code: q.code ?? '',
      type: q.type,
      body: normalizeContent(q.body),
      explanation: q.explanation ? normalizeContent(q.explanation) : null,
      examIds: (q.examMaps ?? []).map((m) => m.examId),
      stageName: q.stageName ?? '',
      subjectId: q.subjectId ?? '',
      chapterId: q.chapterId ?? '',
      topicId: q.topicId ?? '',
      subtopicId: q.subtopicId ?? '',
      passageId: q.passageId ?? '',
      difficulty: q.difficulty ?? 2,
      numericAnswer: q.numericAnswer ?? '',
      numericMin: q.numericMin ?? '',
      numericMax: q.numericMax ?? '',
      numericTolerance: q.numericTolerance ?? '0',
      acceptedAnswersText: (q.acceptedAnswers?.acceptedAnswers ?? []).join(' | '),
      caseSensitive: Boolean(q.acceptedAnswers?.caseSensitive),
      matchingPairs: q.answerKey?.length ? q.answerKey : [{ leftId: '1', rightId: 'A' }],
      wordLimit: q.rubric?.wordLimit ?? '',
      charLimit: q.rubric?.charLimit ?? '',
      allowMathInput: Boolean(q.rubric?.allowMathInput),
      allowAttachment: Boolean(q.rubric?.allowAttachment),
      rubricNotes: q.rubric?.rubricNotes ?? '',
      defaultMarks: Number(q.defaultMarks ?? 1),
      defaultNegativeMarks: Number(q.defaultNegativeMarks ?? 0),
      source: q.source ?? '',
      previousYear: q.previousYear ?? '',
      examDate: q.examDate ? String(q.examDate).slice(0, 10) : '',
      shift: q.shift ?? '',
      tagsText: Array.isArray(q.tags) ? q.tags.join(', ') : '',
      status: q.status ?? 'DRAFT',
      options: (q.options ?? []).map((o, i) => ({
        id: o.id,
        code: o.code ?? String.fromCharCode(65 + i),
        body: normalizeContent(o.body),
        isCorrect: Boolean(o.isCorrect),
        sort: o.sort ?? i,
      })),
    })
  }, [isNew, detail.data])

  const subjects = tree.data?.items ?? []
  const chapters = subjects.find((s) => s.id === form.subjectId)?.chapters ?? []
  const topics = chapters.find((c) => c.id === form.chapterId)?.topics ?? []
  const subtopics = topics.find((t) => t.id === form.topicId)?.subtopics ?? []

  const buildPayload = (statusOverride) => {
    const usesOptions = ['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'ASSERTION_REASON', 'MATCHING'].includes(form.type)
    const num = (v) => (v === '' || v == null ? null : Number(v))
    return {
      code: form.code || null,
      type: form.type,
      body: form.body,
      explanation: form.explanation,
      examIds: form.examIds,
      stageName: form.stageName || null,
      subjectId: form.subjectId || null,
      chapterId: form.chapterId || null,
      topicId: form.topicId || null,
      subtopicId: form.subtopicId || null,
      passageId: form.passageId || null,
      difficulty: form.difficulty ? Number(form.difficulty) : null,
      numericAnswer: form.type === 'NUMERIC' ? num(form.numericAnswer) : null,
      numericMin: form.type === 'NUMERIC' ? num(form.numericMin) : null,
      numericMax: form.type === 'NUMERIC' ? num(form.numericMax) : null,
      numericTolerance: form.type === 'NUMERIC' ? (num(form.numericTolerance) ?? 0) : null,
      acceptedAnswers:
        form.type === 'FILL_BLANK'
          ? {
              acceptedAnswers: form.acceptedAnswersText
                .split('|')
                .map((s) => s.trim())
                .filter(Boolean),
              caseSensitive: form.caseSensitive,
              trimWhitespace: true,
            }
          : null,
      answerKey: form.type === 'MATCHING' ? form.matchingPairs : null,
      rubric:
        form.type === 'DESCRIPTIVE'
          ? {
              wordLimit: num(form.wordLimit) ?? undefined,
              charLimit: num(form.charLimit) ?? undefined,
              allowMathInput: form.allowMathInput,
              allowAttachment: form.allowAttachment,
              rubricNotes: form.rubricNotes || undefined,
            }
          : null,
      defaultMarks: Number(form.defaultMarks) || 1,
      defaultNegativeMarks: Number(form.defaultNegativeMarks) || 0,
      source: form.source || null,
      previousYear: num(form.previousYear),
      examDate: form.examDate || null,
      shift: form.shift || null,
      tags: form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      status: statusOverride ?? form.status,
      options: usesOptions ? form.options.map((o, idx) => ({ ...o, sort: idx })) : [],
    }
  }

  const save = useQbMutation((payload) => (isNew ? qbApi.createQuestion(payload) : qbApi.updateQuestion(id, payload)), {
    onSuccess: (res) => {
      setDuplicates(res.duplicateWarnings ?? [])
      toast(isNew ? 'Question created' : 'Question saved')
      if (isNew && res.question?.id) navigate(`/admin/questions/${res.question.id}`, { replace: true })
    },
  })

  const duplicate = useQbMutation(() => qbApi.duplicateQuestion(id), {
    onSuccess: (copy) => {
      toast('Duplicated as draft')
      navigate(`/admin/questions/${copy.id}`)
    },
  })

  if (!isNew && detail.isPending) return <Spinner />
  if (!isNew && detail.isError) return <ErrorBox error={detail.error} onRetry={() => detail.refetch()} />

  const usesOptions = ['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'ASSERTION_REASON', 'MATCHING'].includes(form.type)
  const previewModel = { ...buildPayload(), passage: (passages.data?.items ?? []).find((p) => p.id === form.passageId) }

  return (
    <div className="space-y-5">
      <PageHeader
        title={isNew ? 'New Question' : `Edit Question ${form.code ? `#${form.code}` : ''}`}
        actions={
          <>
            {!isNew && <StatusBadge status={form.status} />}
            <Button icon={Eye} onClick={() => setShowPreview(true)}>
              CBT Preview
            </Button>
            {!isNew && (
              <Button icon={History} onClick={() => setShowHistory(true)}>
                History
              </Button>
            )}
            {!isNew && (
              <Button icon={Copy} onClick={() => duplicate.mutate()}>
                Duplicate
              </Button>
            )}
          </>
        }
      >
        <Link to="/admin/questions" className="mb-1 inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
          <ArrowLeft className="size-4" /> Question Bank
        </Link>
      </PageHeader>

      {duplicates.length > 0 && (
        <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Possible duplicate detected:</strong> {duplicates.length} existing question(s) share normalized content (IDs: {duplicates.map((d) => d.id).join(', ')}).
        </div>
      )}

      {save.error && <ErrorBox error={save.error} />}

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-5">
          <Card title="Classification & Exam Mapping" bodyClass="p-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Question Type</label>
              <select
                value={form.type}
                onChange={(e) => {
                  const nextType = e.target.value
                  setForm((f) => ({
                    ...f,
                    type: nextType,
                    options:
                      nextType === 'TRUE_FALSE'
                        ? [
                            { code: 'A', body: { schemaVersion: 1, translations: { en: [{ type: 'text', value: 'True' }], hi: [{ type: 'text', value: 'सत्य' }] }, commonBlocks: [] }, isCorrect: true, sort: 0 },
                            { code: 'B', body: { schemaVersion: 1, translations: { en: [{ type: 'text', value: 'False' }], hi: [{ type: 'text', value: 'असत्य' }] }, commonBlocks: [] }, isCorrect: false, sort: 1 },
                          ]
                        : f.options,
                  }))
                }}
                className={inputCls}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Question Code</label>
              <input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} placeholder="SSC-MATH-001" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Difficulty (1–5)</label>
              <select value={form.difficulty} onChange={(e) => setForm((f) => ({ ...f, difficulty: Number(e.target.value) }))} className={inputCls}>
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    {d} — {['Very Easy', 'Easy', 'Medium', 'Hard', 'Very Hard'][d - 1]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Subject</label>
              <select value={form.subjectId} onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value, chapterId: '', topicId: '', subtopicId: '' }))} className={inputCls}>
                <option value="">— Select —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Chapter</label>
              <select value={form.chapterId} disabled={!form.subjectId} onChange={(e) => setForm((f) => ({ ...f, chapterId: e.target.value, topicId: '', subtopicId: '' }))} className={inputCls}>
                <option value="">— Select —</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Topic</label>
              <select value={form.topicId} disabled={!form.chapterId} onChange={(e) => setForm((f) => ({ ...f, topicId: e.target.value, subtopicId: '' }))} className={inputCls}>
                <option value="">— Select —</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Subtopic</label>
              <select value={form.subtopicId} disabled={!form.topicId} onChange={(e) => setForm((f) => ({ ...f, subtopicId: e.target.value }))} className={inputCls}>
                <option value="">— Optional —</option>
                {subtopics.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-semibold text-ink">Shared Passage / DI Set</label>
                <button type="button" onClick={() => setShowPassageModal(true)} className="text-xs font-semibold text-primary-700 hover:underline">
                  + New Passage
                </button>
              </div>
              <select value={form.passageId} onChange={(e) => setForm((f) => ({ ...f, passageId: e.target.value }))} className={inputCls}>
                <option value="">— None —</option>
                {(passages.data?.items ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title || p.id}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Stage</label>
              <input value={form.stageName} onChange={(e) => setForm((f) => ({ ...f, stageName: e.target.value }))} placeholder="Tier 1 / Prelims" className={inputCls} />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-ink">Reusable Across Examinations</label>
              <div className="flex flex-wrap gap-1.5 rounded-md border border-slate-200 p-2">
                {(exams.data ?? []).map((ex) => {
                  const active = form.examIds.includes(ex.id)
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, examIds: active ? f.examIds.filter((x) => x !== ex.id) : [...f.examIds, ex.id] }))}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                    >
                      {ex.name}
                    </button>
                  )
                })}
              </div>
            </div>
          </Card>

          <Card title="Question Content (English, Hindi, Math & Images)" bodyClass="p-4">
            <MultilingualBlocksEditor label="Question Stem" value={form.body} onChange={(body) => setForm((f) => ({ ...f, body }))} />
          </Card>

          {usesOptions && (
            <Card
              title="Answer Options (Text, Math, or JPG/PNG Images)"
              actions={
                <Button size="sm" icon={Plus} onClick={() => setForm((f) => ({ ...f, options: [...f.options, makeBlankOption(f.options.length)] }))}>
                  Add Option
                </Button>
              }
              bodyClass="p-4 space-y-3"
            >
              {form.options.map((opt, idx) => (
                <div key={idx} className={`rounded-md border p-3 ${opt.isCorrect ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'}`}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                      <input
                        type={form.type === 'MCQ_MULTI' ? 'checkbox' : 'radio'}
                        name="correctOption"
                        checked={opt.isCorrect}
                        onChange={(e) => {
                          const checked = e.target.checked
                          setForm((f) => ({
                            ...f,
                            options: f.options.map((o, i) =>
                              form.type === 'MCQ_MULTI' ? (i === idx ? { ...o, isCorrect: checked } : o) : { ...o, isCorrect: i === idx },
                            ),
                          }))
                        }}
                        className="size-4 accent-emerald-600"
                      />
                      Option {opt.code} {opt.isCorrect && <span className="text-xs text-emerald-700">(Correct Answer)</span>}
                    </label>
                    {form.options.length > 2 && (
                      <Button size="icon" variant="dangerGhost" onClick={() => setForm((f) => ({ ...f, options: f.options.filter((_, i) => i !== idx) }))}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                  <MultilingualBlocksEditor
                    compact
                    value={opt.body}
                    onChange={(body) => setForm((f) => ({ ...f, options: f.options.map((o, i) => (i === idx ? { ...o, body } : o)) }))}
                  />
                </div>
              ))}
            </Card>
          )}

          {form.type === 'NUMERIC' && (
            <Card title="Numerical Answer Configuration" bodyClass="p-4 grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Exact Answer</label>
                <input type="number" step="any" value={form.numericAnswer} onChange={(e) => setForm((f) => ({ ...f, numericAnswer: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Range Min</label>
                <input type="number" step="any" value={form.numericMin} onChange={(e) => setForm((f) => ({ ...f, numericMin: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Range Max</label>
                <input type="number" step="any" value={form.numericMax} onChange={(e) => setForm((f) => ({ ...f, numericMax: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Tolerance (±)</label>
                <input type="number" step="any" value={form.numericTolerance} onChange={(e) => setForm((f) => ({ ...f, numericTolerance: e.target.value }))} className={inputCls} />
              </div>
            </Card>
          )}

          {form.type === 'FILL_BLANK' && (
            <Card title="Fill in the Blanks Configuration" bodyClass="p-4 space-y-2">
              <label className="block text-xs font-semibold text-ink">Accepted Answers (separate multiple accepted answers with | )</label>
              <input value={form.acceptedAnswersText} onChange={(e) => setForm((f) => ({ ...f, acceptedAnswersText: e.target.value }))} placeholder="New Delhi | Delhi" className={inputCls} />
              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={form.caseSensitive} onChange={(e) => setForm((f) => ({ ...f, caseSensitive: e.target.checked }))} />
                Case-sensitive matching
              </label>
            </Card>
          )}

          {form.type === 'DESCRIPTIVE' && (
            <Card title="Descriptive Question & Evaluation Rubric" bodyClass="p-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Word Limit</label>
                  <input type="number" value={form.wordLimit} onChange={(e) => setForm((f) => ({ ...f, wordLimit: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Character Limit</label>
                  <input type="number" value={form.charLimit} onChange={(e) => setForm((f) => ({ ...f, charLimit: e.target.value }))} className={inputCls} />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={form.allowMathInput} onChange={(e) => setForm((f) => ({ ...f, allowMathInput: e.target.checked }))} />
                  Allow visual math input
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={form.allowAttachment} onChange={(e) => setForm((f) => ({ ...f, allowAttachment: e.target.checked }))} />
                  Allow answer sheet attachment
                </label>
              </div>
              <textarea rows={3} value={form.rubricNotes} onChange={(e) => setForm((f) => ({ ...f, rubricNotes: e.target.value }))} placeholder="Evaluator rubric guidelines…" className={inputCls} />
            </Card>
          )}

          <Card title="Bilingual Solution & Explanation" bodyClass="p-4">
            <MultilingualBlocksEditor
              label="Detailed Step-by-Step Solution (Optional)"
              value={form.explanation ?? EMPTY_CONTENT}
              onChange={(explanation) => setForm((f) => ({ ...f, explanation }))}
            />
          </Card>

          <Card title="Marks, PYQ Metadata & Tags" bodyClass="p-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Default Marks (+)</label>
              <input type="number" step="any" value={form.defaultMarks} onChange={(e) => setForm((f) => ({ ...f, defaultMarks: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Negative Marks (-)</label>
              <input type="number" step="any" value={form.defaultNegativeMarks} onChange={(e) => setForm((f) => ({ ...f, defaultNegativeMarks: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Previous Year</label>
              <input type="number" value={form.previousYear} onChange={(e) => setForm((f) => ({ ...f, previousYear: e.target.value }))} placeholder="2024" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Exam Date</label>
              <input type="date" value={form.examDate} onChange={(e) => setForm((f) => ({ ...f, examDate: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Shift</label>
              <input value={form.shift} onChange={(e) => setForm((f) => ({ ...f, shift: e.target.value }))} placeholder="Shift 1" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Source</label>
              <input value={form.source} onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))} placeholder="Official Paper / Editorial" className={inputCls} />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-ink">Tags (comma separated)</label>
              <input value={form.tagsText} onChange={(e) => setForm((f) => ({ ...f, tagsText: e.target.value }))} placeholder="algebra, ssc-cgl, pyq" className={inputCls} />
            </div>
          </Card>

          <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white/95 p-3 backdrop-blur">
            <Button variant="primary" icon={Save} busy={save.isPending} onClick={() => save.mutate(buildPayload())}>
              {isNew ? 'Save as Draft' : 'Save Changes'}
            </Button>
            <Button icon={CheckCircle2} busy={save.isPending} onClick={() => save.mutate(buildPayload('APPROVED'))}>
              Save & Approve
            </Button>
            <Button variant="accent" icon={Send} busy={save.isPending} onClick={() => save.mutate(buildPayload('PUBLISHED'))}>
              Save & Publish
            </Button>
          </div>
        </div>

        <div className="hidden xl:block">
          <div className="sticky top-6 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Live CBT Preview</p>
            <QuestionPreviewCard question={previewModel} showSolutionDefault />
          </div>
        </div>
      </div>

      {showPreview && (
        <Modal title="Full CBT Preview" size="lg" onClose={() => setShowPreview(false)}>
          <QuestionPreviewCard question={previewModel} showSolutionDefault />
        </Modal>
      )}

      {showHistory && (
        <Modal title="Question Revision History" size="lg" onClose={() => setShowHistory(false)}>
          {revisions.isPending ? (
            <Spinner />
          ) : (revisions.data?.items?.length ?? 0) === 0 ? (
            <p className="text-sm text-slate-500">No earlier revisions yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded border border-slate-200">
              {revisions.data.items.map((rev) => (
                <li key={rev.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span>Saved before {new Date(rev.createdAt).toLocaleString()}</span>
                  <Button size="sm" icon={Undo2} busy={restoreRevision.isPending} onClick={() => restoreRevision.mutate(rev.id)}>
                    Restore
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}

      {showPassageModal && (
        <Modal
          title="New Shared Passage / Data Interpretation Set"
          size="lg"
          onClose={() => setShowPassageModal(false)}
          footer={
            <>
              <Button onClick={() => setShowPassageModal(false)}>Cancel</Button>
              <Button variant="primary" busy={createPassage.isPending} onClick={() => createPassage.mutate(passageDraft)}>
                Create Passage
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Passage Title</label>
              <input value={passageDraft.title} onChange={(e) => setPassageDraft((d) => ({ ...d, title: e.target.value }))} placeholder="e.g. Reading Comprehension Set 1 / DI Bar Graph" className={inputCls} />
            </div>
            <MultilingualBlocksEditor label="Passage Content" value={passageDraft.content} onChange={(content) => setPassageDraft((d) => ({ ...d, content }))} />
          </div>
        </Modal>
      )}
    </div>
  )
}
