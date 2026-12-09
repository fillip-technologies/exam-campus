import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { qbApi, useQbMutation, useTaxonomyTree } from '../../api/questionBank'
import { slugify } from '../../formValues'
import { Button, Card, Empty, ErrorBox, PageHeader, Spinner, inputCls, useConfirm, useToast } from '../../ui'

/**
 * Normalized Subject -> Chapter -> Topic -> Subtopic management (reusable across all exams).
 */
export default function SubjectsPage() {
  const tree = useTaxonomyTree()
  const toast = useToast()
  const confirm = useConfirm()
  const [selectedSubject, setSelectedSubject] = useState(null)
  const [selectedChapter, setSelectedChapter] = useState(null)
  const [selectedTopic, setSelectedTopic] = useState(null)
  const [forms, setForms] = useState({ subject: '', chapter: '', topic: '', subtopic: '' })

  const create = useQbMutation(
    ({ level, name, parentId }) => {
      const slug = slugify(name)
      if (level === 'subject') return qbApi.createSubject({ name, slug })
      if (level === 'chapter') return qbApi.createChapter({ subjectId: parentId, name, slug })
      if (level === 'topic') return qbApi.createTopic({ chapterId: parentId, name, slug })
      return qbApi.createSubtopic({ topicId: parentId, name, slug })
    },
    {
      onSuccess: (_, vars) => {
        toast(`${vars.level} added`)
        setForms((f) => ({ ...f, [vars.level]: '' }))
      },
      onError: (err) => toast(err?.message ?? 'Failed to add', 'error'),
    },
  )

  const remove = useQbMutation(
    ({ level, id }) => {
      if (level === 'subject') return qbApi.deleteSubject(id)
      if (level === 'chapter') return qbApi.deleteChapter(id)
      if (level === 'topic') return qbApi.deleteTopic(id)
      return qbApi.deleteSubtopic(id)
    },
    { onSuccess: () => toast('Deleted') },
  )

  const subjects = tree.data?.items ?? []
  const activeSub = subjects.find((s) => s.id === selectedSubject) ?? subjects[0] ?? null
  const chapters = activeSub?.chapters ?? []
  const activeChap = chapters.find((c) => c.id === selectedChapter) ?? chapters[0] ?? null
  const topics = activeChap?.topics ?? []
  const activeTopic = topics.find((t) => t.id === selectedTopic) ?? topics[0] ?? null
  const subtopics = activeTopic?.subtopics ?? []

  const addItem = (level, parentId) => {
    const name = forms[level].trim()
    if (!name) return
    create.mutate({ level, name, parentId })
  }

  const onDelete = async (level, row) => {
    const ok = await confirm({ title: `Delete ${level}?`, message: `Remove "${row.name}"? Linked questions will stay intact.`, confirmLabel: 'Delete', danger: true })
    if (ok) remove.mutate({ level, id: row.id })
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Subjects & Syllabus Hierarchy" subtitle="Normalized Subject → Chapter → Topic → Subtopic shared across SSC, Banking, Railway, UPSC, PSC & Academic exams." />
      {tree.isPending ? (
        <Spinner />
      ) : tree.isError ? (
        <ErrorBox error={tree.error} onRetry={() => tree.refetch()} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { level: 'subject', title: '1. Subjects', rows: subjects, activeId: activeSub?.id, onPick: (id) => { setSelectedSubject(id); setSelectedChapter(null); setSelectedTopic(null) }, parentId: null, enabled: true },
            { level: 'chapter', title: `2. Chapters${activeSub ? ` (${activeSub.name})` : ''}`, rows: chapters, activeId: activeChap?.id, onPick: (id) => { setSelectedChapter(id); setSelectedTopic(null) }, parentId: activeSub?.id, enabled: Boolean(activeSub) },
            { level: 'topic', title: `3. Topics${activeChap ? ` (${activeChap.name})` : ''}`, rows: topics, activeId: activeTopic?.id, onPick: setSelectedTopic, parentId: activeChap?.id, enabled: Boolean(activeChap) },
            { level: 'subtopic', title: `4. Subtopics${activeTopic ? ` (${activeTopic.name})` : ''}`, rows: subtopics, activeId: null, onPick: () => {}, parentId: activeTopic?.id, enabled: Boolean(activeTopic) },
          ].map((col) => (
            <Card key={col.level} title={col.title} bodyClass="p-3 space-y-3">
              {col.enabled ? (
                <div className="flex gap-1.5">
                  <input
                    value={forms[col.level]}
                    onChange={(e) => setForms((f) => ({ ...f, [col.level]: e.target.value }))}
                    placeholder={`New ${col.level}…`}
                    className={inputCls}
                    onKeyDown={(e) => e.key === 'Enter' && addItem(col.level, col.parentId)}
                  />
                  <Button size="icon" variant="primary" aria-label={`Add ${col.level}`} disabled={!forms[col.level].trim() || create.isPending} onClick={() => addItem(col.level, col.parentId)}>
                    <Plus className="size-4" />
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Select parent first.</p>
              )}

              {col.rows.length === 0 ? (
                <Empty>No {col.level}s yet.</Empty>
              ) : (
                <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200">
                  {col.rows.map((r) => (
                    <li key={r.id} className={`flex items-center gap-1 px-2.5 py-2 text-sm ${col.activeId === r.id ? 'bg-primary-50 font-semibold text-primary-900' : 'hover:bg-slate-50'}`}>
                      <button type="button" onClick={() => col.onPick(r.id)} className="min-w-0 flex-1 truncate text-left">
                        {r.name}
                      </button>
                      <Button size="icon" variant="dangerGhost" aria-label={`Delete ${r.name}`} onClick={() => onDelete(col.level, r)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
