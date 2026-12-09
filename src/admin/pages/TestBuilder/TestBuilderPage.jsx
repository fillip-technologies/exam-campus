import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Eye, Plus, Save, Send, Trash2, Wand2 } from 'lucide-react'
import { useAdminRow, useOptions } from '../../api'
import { useQuestionsList, useTaxonomyTree } from '../../api/questionBank'
import { tbApi, useTbMutation, useTestAttempts, useTestDetail } from '../../api/testBuilder'
import QuestionPreviewCard from '@/components/cbt/QuestionPreviewCard'
import ContentBlockRenderer from '@/components/cbt/ContentBlockRenderer'
import { Badge, Button, Card, Empty, ErrorBox, Modal, PageHeader, Spinner, StatusBadge, inputCls, useToast } from '../../ui'

const KINDS = ['FULL_LENGTH', 'SECTIONAL', 'SUBJECT', 'CHAPTER', 'TOPIC', 'PYQ', 'MINI_MOCK', 'DAILY_PRACTICE', 'WEEKLY', 'FREE', 'CUSTOM', 'TYPING']

function blankForm() {
  return {
    title: '',
    seriesId: '',
    examId: '',
    stageName: '',
    kind: 'FULL_LENGTH',
    difficulty: 'Medium',
    languagesText: 'en, hi',
    durationMinutes: 60,
    totalMarks: 100,
    instructions: '',
    isFree: false,
    generationMode: 'FIXED',
    randomRules: [],
    attemptLimit: '',
    availableFrom: '',
    availableUntil: '',
    resultPolicy: 'IMMEDIATE',
    solutionPolicy: 'IMMEDIATE',
    rankingPolicy: 'NONE',
    shuffleQuestions: true,
    shuffleOptions: true,
    allowLanguageSwitch: true,
    calculatorAllowed: false,
    roughWorkAllowed: true,
    sectionLocking: false,
    allowSectionSwitch: true,
  }
}

export default function TestBuilderPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const [params] = useSearchParams()
  const back = params.get('back') ?? '/admin/tests'
  const navigate = useNavigate()
  const toast = useToast()

  const detail = useTestDetail(id)
  const series = useOptions('series')
  const exams = useOptions('exams')
  const tree = useTaxonomyTree()

  const [tab, setTab] = useState('config')
  const [form, setForm] = useState(blankForm)
  const [sectionDraft, setSectionDraft] = useState({ name: '', subjectId: '', durationMinutes: '', positiveMarks: 1, negativeMarks: 0.25, isQualifying: false, isOptional: false })
  const [assigned, setAssigned] = useState([])
  const [qFilter, setQFilter] = useState({ q: '', subjectId: '', status: 'PUBLISHED', page: 1, pageSize: 20 })
  const [patternStageId, setPatternStageId] = useState('')
  const [showPreview, setShowPreview] = useState(false)

  const examDetail = useAdminRow('exams', form.examId || null)
  const qbList = useQuestionsList(qFilter)
  const attempts = useTestAttempts(id, tab === 'attempts')

  useEffect(() => {
    if (isNew) {
      setForm(blankForm())
      setAssigned([])
      return
    }
    const t = detail.data
    if (!t) return
    setForm({
      title: t.title ?? '',
      seriesId: t.seriesId ?? '',
      examId: t.examId ?? '',
      stageName: t.stageName ?? '',
      kind: t.kind ?? 'FULL_LENGTH',
      difficulty: t.difficulty ?? 'Medium',
      languagesText: Array.isArray(t.language) ? t.language.join(', ') : 'en',
      durationMinutes: t.durationMinutes ?? 60,
      totalMarks: t.totalMarks ?? 100,
      instructions: t.instructions ?? '',
      isFree: Boolean(t.isFree),
      generationMode: t.generationMode ?? 'FIXED',
      randomRules: Array.isArray(t.randomRules) ? t.randomRules : [],
      attemptLimit: t.attemptLimit ?? '',
      availableFrom: t.availableFrom ? String(t.availableFrom).slice(0, 16) : '',
      availableUntil: t.availableUntil ? String(t.availableUntil).slice(0, 16) : '',
      resultPolicy: t.resultPolicy ?? 'IMMEDIATE',
      solutionPolicy: t.solutionPolicy ?? 'IMMEDIATE',
      rankingPolicy: t.rankingPolicy ?? 'NONE',
      shuffleQuestions: Boolean(t.shuffleQuestions),
      shuffleOptions: Boolean(t.shuffleOptions),
      allowLanguageSwitch: Boolean(t.allowLanguageSwitch),
      calculatorAllowed: Boolean(t.calculatorAllowed),
      roughWorkAllowed: Boolean(t.roughWorkAllowed),
      sectionLocking: Boolean(t.sectionLocking),
      allowSectionSwitch: Boolean(t.allowSectionSwitch),
    })
    setAssigned(
      (t.questions ?? []).map((tq, idx) => ({
        questionId: tq.questionId,
        sectionId: tq.sectionId ?? '',
        marks: Number(tq.marks),
        negativeMarks: Number(tq.negativeMarks),
        isMandatory: Boolean(tq.isMandatory),
        sort: tq.sort ?? idx,
        question: tq.question,
      })),
    )
  }, [isNew, detail.data])

  const save = useTbMutation(
    () => {
      const payload = {
        seriesId: form.seriesId || null,
        examId: form.examId || null,
        stageName: form.stageName || null,
        title: form.title.trim(),
        kind: form.kind,
        difficulty: form.difficulty || null,
        language: form.languagesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        durationMinutes: Number(form.durationMinutes),
        totalMarks: Number(form.totalMarks),
        instructions: form.instructions || null,
        isFree: form.isFree,
        generationMode: form.generationMode,
        randomRules: form.generationMode === 'RANDOM' ? form.randomRules : null,
        attemptLimit: form.attemptLimit === '' ? null : Number(form.attemptLimit),
        availableFrom: form.availableFrom || null,
        availableUntil: form.availableUntil || null,
        resultPolicy: form.resultPolicy,
        solutionPolicy: form.solutionPolicy,
        rankingPolicy: form.rankingPolicy,
        shuffleQuestions: form.shuffleQuestions,
        shuffleOptions: form.shuffleOptions,
        allowLanguageSwitch: form.allowLanguageSwitch,
        calculatorAllowed: form.calculatorAllowed,
        roughWorkAllowed: form.roughWorkAllowed,
        sectionLocking: form.sectionLocking,
        allowSectionSwitch: form.allowSectionSwitch,
      }
      return isNew ? tbApi.createTest(payload) : tbApi.updateTest(id, payload)
    },
    {
      onSuccess: (saved) => {
        toast(isNew ? 'Test created' : 'Configuration saved')
        if (isNew && saved?.id) navigate(`/admin/tests/${saved.id}`, { replace: true })
      },
    },
  )

  const addSection = useTbMutation(
    () =>
      tbApi.addSection(id, {
        name: sectionDraft.name.trim(),
        subjectId: sectionDraft.subjectId || null,
        durationMinutes: sectionDraft.durationMinutes ? Number(sectionDraft.durationMinutes) : null,
        positiveMarks: Number(sectionDraft.positiveMarks) || 1,
        negativeMarks: Number(sectionDraft.negativeMarks) || 0,
        isQualifying: sectionDraft.isQualifying,
        isOptional: sectionDraft.isOptional,
        sort: (detail.data?.sections?.length ?? 0),
      }),
    {
      onSuccess: () => {
        toast('Section added')
        setSectionDraft({ name: '', subjectId: '', durationMinutes: '', positiveMarks: 1, negativeMarks: 0.25, isQualifying: false, isOptional: false })
      },
    },
  )
  const delSection = useTbMutation((sectionId) => tbApi.deleteSection(id, sectionId), { onSuccess: () => toast('Section removed') })
  const saveQuestions = useTbMutation(() => tbApi.assignQuestions(id, assigned.map((a, idx) => ({ questionId: a.questionId, sectionId: a.sectionId || null, marks: Number(a.marks), negativeMarks: Number(a.negativeMarks), isMandatory: a.isMandatory, sort: idx }))), {
    onSuccess: () => toast('Question paper saved'),
  })
  const clonePattern = useTbMutation(() => tbApi.clonePattern(id, patternStageId), { onSuccess: () => toast('Exam pattern cloned into test sections') })
  const publish = useTbMutation(() => tbApi.publishTest(id), { onSuccess: () => toast('Test published & TestVersion frozen') })
  const duplicate = useTbMutation(() => tbApi.duplicateTest(id), { onSuccess: (c) => navigate(`/admin/tests/${c.id}`) })
  const validateRandom = useTbMutation(() => tbApi.randomPreview(id), { onSuccess: () => toast('Random rules verified against Question Bank!') })

  if (!isNew && detail.isPending) return <Spinner />
  if (!isNew && detail.isError) return <ErrorBox error={detail.error} onRetry={() => detail.refetch()} />

  const sections = detail.data?.sections ?? []
  const subjects = tree.data?.items ?? []

  return (
    <div className="space-y-5">
      <PageHeader
        title={isNew ? 'New Test Paper' : detail.data?.title}
        subtitle={detail.data?.activeVersionId ? `Active Version Frozen (${detail.data._count?.versions ?? 1} versions)` : 'Draft Test Configuration'}
        actions={
          !isNew && (
            <>
              <StatusBadge status={detail.data?.status} />
              <Button icon={Eye} onClick={() => setShowPreview(true)}>
                Preview Paper
              </Button>
              <Button icon={Copy} onClick={() => duplicate.mutate()}>
                Duplicate
              </Button>
              <Button variant="accent" icon={Send} busy={publish.isPending} onClick={() => publish.mutate()}>
                Publish & Freeze Version
              </Button>
            </>
          )
        }
      >
        <Link to={back} className="mb-1 inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
          <ArrowLeft className="size-4" /> Back
        </Link>
      </PageHeader>

      {(save.error || publish.error || validateRandom.error) && <ErrorBox error={save.error || publish.error || validateRandom.error} />}

      {!isNew && (
        <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-slate-200">
          {[
            ['config', '1. Config & Pattern'],
            ['sections', `2. Sections (${sections.length})`],
            ['paper', form.generationMode === 'RANDOM' ? '3. Random Paper Rules' : `3. Assign Questions (${assigned.length})`],
            ['attempts', `4. Student Attempts (${detail.data?._count?.attempts ?? 0})`],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${tab === k ? 'border-primary-600 text-primary-800' : 'border-transparent text-slate-500 hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {(isNew || tab === 'config') && (
        <div className="space-y-4">
          <Card title="Test Metadata & Linkages" bodyClass="p-4 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-ink">Test Title</label>
              <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Test Type</label>
              <select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))} className={inputCls}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Test Series (Optional)</label>
              <select value={form.seriesId} onChange={(e) => setForm((f) => ({ ...f, seriesId: e.target.value }))} className={inputCls}>
                <option value="">— Standalone / Free —</option>
                {(series.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Exam</label>
              <select value={form.examId} onChange={(e) => setForm((f) => ({ ...f, examId: e.target.value }))} className={inputCls}>
                <option value="">— Select —</option>
                {(exams.data ?? []).map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Stage</label>
              <input value={form.stageName} onChange={(e) => setForm((f) => ({ ...f, stageName: e.target.value }))} placeholder="Tier 1 / Prelims" className={inputCls} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Duration (Minutes)</label>
              <input type="number" value={form.durationMinutes} onChange={(e) => setForm((f) => ({ ...f, durationMinutes: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Total Marks</label>
              <input type="number" value={form.totalMarks} onChange={(e) => setForm((f) => ({ ...f, totalMarks: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Allowed Languages (comma-sep)</label>
              <input value={form.languagesText} onChange={(e) => setForm((f) => ({ ...f, languagesText: e.target.value }))} className={inputCls} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Paper Generation Mode</label>
              <select value={form.generationMode} onChange={(e) => setForm((f) => ({ ...f, generationMode: e.target.value }))} className={inputCls}>
                <option value="FIXED">FIXED (Comparable / Ranked)</option>
                <option value="RANDOM">RANDOM (Dynamic Rule Pool)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Attempt Limit (blank = unlimited)</label>
              <input type="number" value={form.attemptLimit} onChange={(e) => setForm((f) => ({ ...f, attemptLimit: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Difficulty</label>
              <input value={form.difficulty} onChange={(e) => setForm((f) => ({ ...f, difficulty: e.target.value }))} className={inputCls} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Result Release Policy</label>
              <select value={form.resultPolicy} onChange={(e) => setForm((f) => ({ ...f, resultPolicy: e.target.value }))} className={inputCls}>
                <option value="IMMEDIATE">IMMEDIATE</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="MANUAL">MANUAL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Solution Release Policy</label>
              <select value={form.solutionPolicy} onChange={(e) => setForm((f) => ({ ...f, solutionPolicy: e.target.value }))} className={inputCls}>
                <option value="IMMEDIATE">IMMEDIATE</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="MANUAL">MANUAL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Ranking Policy</label>
              <select value={form.rankingPolicy} onChange={(e) => setForm((f) => ({ ...f, rankingPolicy: e.target.value }))} className={inputCls}>
                <option value="NONE">NONE</option>
                <option value="FIRST_ATTEMPT">FIRST ATTEMPT</option>
                <option value="BEST_ATTEMPT">BEST ATTEMPT</option>
              </select>
            </div>

            <div className="sm:col-span-3 flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-700">
              {[
                ['isFree', 'Free sample test'],
                ['shuffleQuestions', 'Shuffle questions'],
                ['shuffleOptions', 'Shuffle options'],
                ['allowLanguageSwitch', 'Allow language switch'],
                ['calculatorAllowed', 'Allow calculator'],
                ['roughWorkAllowed', 'Allow rough pad'],
                ['sectionLocking', 'Section locking'],
                ['allowSectionSwitch', 'Allow section switch'],
              ].map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(form[key])} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))} />
                  {label}
                </label>
              ))}
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-ink">Test Instructions</label>
              <textarea rows={3} value={form.instructions} onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))} className={inputCls} />
            </div>
          </Card>

          {!isNew && form.examId && (examDetail.data?.patternStages?.length ?? 0) > 0 && (
            <Card title="Clone Sections from Master Exam Pattern" bodyClass="p-4 flex flex-wrap items-center gap-2">
              <select value={patternStageId} onChange={(e) => setPatternStageId(e.target.value)} className={`${inputCls} max-w-sm`}>
                <option value="">Pick an Exam Pattern Stage…</option>
                {(examDetail.data?.patternStages ?? []).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
              <Button icon={Wand2} disabled={!patternStageId} busy={clonePattern.isPending} onClick={() => clonePattern.mutate()}>
                Clone Pattern Template
              </Button>
            </Card>
          )}

          <Button variant="primary" icon={Save} busy={save.isPending} onClick={() => save.mutate()}>
            {isNew ? 'Create Test Paper' : 'Save Configuration'}
          </Button>
        </div>
      )}

      {!isNew && tab === 'sections' && (
        <Card title="Subject-Wise Sections & Marking Schemes" bodyClass="p-4 space-y-4">
          <div className="grid gap-2 sm:grid-cols-6 sm:items-end">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-ink">Section Name</label>
              <input value={sectionDraft.name} onChange={(e) => setSectionDraft((s) => ({ ...s, name: e.target.value }))} placeholder="Quantitative Aptitude" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Subject</label>
              <select value={sectionDraft.subjectId} onChange={(e) => setSectionDraft((s) => ({ ...s, subjectId: e.target.value }))} className={inputCls}>
                <option value="">Optional</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Timer (min)</label>
              <input type="number" value={sectionDraft.durationMinutes} onChange={(e) => setSectionDraft((s) => ({ ...s, durationMinutes: e.target.value }))} placeholder="Auto" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">+ / - Marks</label>
              <div className="flex gap-1">
                <input type="number" step="any" value={sectionDraft.positiveMarks} onChange={(e) => setSectionDraft((s) => ({ ...s, positiveMarks: e.target.value }))} className={inputCls} />
                <input type="number" step="any" value={sectionDraft.negativeMarks} onChange={(e) => setSectionDraft((s) => ({ ...s, negativeMarks: e.target.value }))} className={inputCls} />
              </div>
            </div>
            <Button variant="primary" icon={Plus} disabled={!sectionDraft.name.trim()} onClick={() => addSection.mutate()}>
              Add
            </Button>
          </div>

          {sections.length === 0 ? (
            <Empty>No sections yet. Add sections above or clone from Exam Pattern.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100 rounded border border-slate-200">
              {sections.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <div>
                    <strong>{s.name}</strong>
                    <span className="ml-2 text-xs text-slate-500">
                      +{s.positiveMarks} / -{s.negativeMarks} {s.durationMinutes ? `· ${s.durationMinutes}m` : ''}
                    </span>
                  </div>
                  <Button size="icon" variant="dangerGhost" onClick={() => delSection.mutate(s.id)} aria-label="Delete section">
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {!isNew && tab === 'paper' && form.generationMode === 'FIXED' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title={`Assigned Questions (${assigned.length})`} actions={<Button size="sm" variant="primary" icon={Save} busy={saveQuestions.isPending} onClick={() => saveQuestions.mutate()}>Save Paper</Button>} bodyClass="p-3 space-y-2 max-h-[38rem] overflow-y-auto">
            {assigned.length === 0 ? (
              <Empty>Pick questions from the Question Bank on the right.</Empty>
            ) : (
              assigned.map((a, idx) => (
                <div key={a.questionId} className="rounded border border-slate-200 p-2.5 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-primary-800">Q{idx + 1}</span>
                    <div className="min-w-0 flex-1 line-clamp-2">
                      <ContentBlockRenderer content={a.question?.body} language="en" inline />
                    </div>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" disabled={idx === 0} onClick={() => setAssigned((prev) => { const n = [...prev]; [n[idx], n[idx - 1]] = [n[idx - 1], n[idx]]; return n })}>
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" disabled={idx === assigned.length - 1} onClick={() => setAssigned((prev) => { const n = [...prev]; [n[idx], n[idx + 1]] = [n[idx + 1], n[idx]]; return n })}>
                        <ArrowDown className="size-3.5" />
                      </Button>
                      <Button size="icon" variant="dangerGhost" onClick={() => setAssigned((prev) => prev.filter((_, i) => i !== idx))}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select value={a.sectionId} onChange={(e) => setAssigned((prev) => prev.map((x, i) => (i === idx ? { ...x, sectionId: e.target.value } : x)))} className={inputCls}>
                      <option value="">No section</option>
                      {sections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input type="number" step="any" value={a.marks} onChange={(e) => setAssigned((prev) => prev.map((x, i) => (i === idx ? { ...x, marks: e.target.value } : x)))} className={inputCls} title="Marks" />
                    <input type="number" step="any" value={a.negativeMarks} onChange={(e) => setAssigned((prev) => prev.map((x, i) => (i === idx ? { ...x, negativeMarks: e.target.value } : x)))} className={inputCls} title="Negative marks" />
                  </div>
                </div>
              ))
            )}
          </Card>

          <Card title="Pick from Centralized Question Bank" bodyClass="p-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input value={qFilter.q} onChange={(e) => setQFilter((f) => ({ ...f, q: e.target.value, page: 1 }))} placeholder="Search code / source…" className={inputCls} />
              <select value={qFilter.subjectId} onChange={(e) => setQFilter((f) => ({ ...f, subjectId: e.target.value, page: 1 }))} className={inputCls}>
                <option value="">All subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="max-h-[32rem] divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200">
              {(qbList.data?.items ?? []).map((q) => {
                const added = assigned.some((a) => a.questionId === q.id)
                return (
                  <div key={q.id} className="flex items-center justify-between gap-2 p-2.5 text-xs">
                    <div className="min-w-0 flex-1 line-clamp-2">
                      <ContentBlockRenderer content={q.body} language="en" inline />
                    </div>
                    <Button
                      size="sm"
                      disabled={added}
                      onClick={() =>
                        setAssigned((prev) => [
                          ...prev,
                          {
                            questionId: q.id,
                            sectionId: sections[0]?.id ?? '',
                            marks: Number(q.defaultMarks ?? 1),
                            negativeMarks: Number(q.defaultNegativeMarks ?? 0),
                            isMandatory: true,
                            sort: prev.length,
                            question: q,
                          },
                        ])
                      }
                    >
                      {added ? 'Added' : 'Add'}
                    </Button>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      {!isNew && tab === 'paper' && form.generationMode === 'RANDOM' && (
        <Card
          title="Random Question Selection Rules"
          actions={
            <div className="flex gap-2">
              <Button size="sm" onClick={() => validateRandom.mutate()}>
                Validate Pool
              </Button>
              <Button size="sm" variant="primary" onClick={() => setForm((f) => ({ ...f, randomRules: [...f.randomRules, { sectionKey: sections[0]?.name ?? 'General', subjectId: '', count: 10, difficultyMix: { easy: 4, medium: 4, hard: 2 } }] }))}>
                Add Rule
              </Button>
            </div>
          }
          bodyClass="p-4 space-y-3"
        >
          {form.randomRules.map((r, idx) => (
            <div key={idx} className="grid gap-2 rounded border border-slate-200 p-3 sm:grid-cols-6">
              <input value={r.sectionKey} onChange={(e) => setForm((f) => ({ ...f, randomRules: f.randomRules.map((x, i) => (i === idx ? { ...x, sectionKey: e.target.value } : x)) }))} placeholder="Section key" className={inputCls} />
              <select value={r.subjectId ?? ''} onChange={(e) => setForm((f) => ({ ...f, randomRules: f.randomRules.map((x, i) => (i === idx ? { ...x, subjectId: e.target.value || undefined } : x)) }))} className={inputCls}>
                <option value="">Any subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input type="number" value={r.count} onChange={(e) => setForm((f) => ({ ...f, randomRules: f.randomRules.map((x, i) => (i === idx ? { ...x, count: Number(e.target.value) } : x)) }))} placeholder="Total" className={inputCls} />
              <input type="number" value={r.difficultyMix?.easy ?? 0} onChange={(e) => setForm((f) => ({ ...f, randomRules: f.randomRules.map((x, i) => (i === idx ? { ...x, difficultyMix: { ...(x.difficultyMix ?? {}), easy: Number(e.target.value) } } : x)) }))} placeholder="Easy" className={inputCls} />
              <input type="number" value={r.difficultyMix?.medium ?? 0} onChange={(e) => setForm((f) => ({ ...f, randomRules: f.randomRules.map((x, i) => (i === idx ? { ...x, difficultyMix: { ...(x.difficultyMix ?? {}), medium: Number(e.target.value) } } : x)) }))} placeholder="Med" className={inputCls} />
              <div className="flex gap-1">
                <input type="number" value={r.difficultyMix?.hard ?? 0} onChange={(e) => setForm((f) => ({ ...f, randomRules: f.randomRules.map((x, i) => (i === idx ? { ...x, difficultyMix: { ...(x.difficultyMix ?? {}), hard: Number(e.target.value) } } : x)) }))} placeholder="Hard" className={inputCls} />
                <Button size="icon" variant="dangerGhost" onClick={() => setForm((f) => ({ ...f, randomRules: f.randomRules.filter((_, i) => i !== idx) }))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
          <Button variant="primary" icon={Save} busy={save.isPending} onClick={() => save.mutate()}>
            Save Random Rules
          </Button>
        </Card>
      )}

      {!isNew && tab === 'attempts' && (
        <Card title="Student Attempts & Results" bodyClass="p-4">
          {attempts.isPending ? (
            <Spinner />
          ) : (attempts.data?.items?.length ?? 0) === 0 ? (
            <Empty>No student attempts yet.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {attempts.data.items.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <strong>{a.user?.name}</strong> ({a.user?.email ?? a.user?.mobile})
                  </span>
                  <span className="flex items-center gap-2 text-xs text-slate-600">
                    <Badge tone={a.status === 'SUBMITTED' || a.status === 'RESULT_PUBLISHED' ? 'PUBLISHED' : 'IN_PROGRESS'}>{a.status}</Badge>
                    {a.score != null && <strong>Score: {a.score}</strong>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {showPreview && (
        <Modal title={`CBT Paper Preview: ${form.title}`} size="lg" onClose={() => setShowPreview(false)}>
          <div className="space-y-4">
            {assigned.length === 0 ? (
              <Empty>No fixed questions assigned yet.</Empty>
            ) : (
              assigned.map((a, idx) => (
                <div key={a.questionId} className="space-y-1">
                  <p className="text-xs font-bold uppercase text-slate-500">Question {idx + 1}</p>
                  <QuestionPreviewCard question={a.question} />
                </div>
              ))
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
