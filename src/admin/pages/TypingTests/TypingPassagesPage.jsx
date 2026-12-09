import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '@/api/client'
import { Badge, Button, Card, Empty, ErrorBox, inputCls, Modal, PageHeader, Spinner, useConfirm, useToast } from '../../ui'

function PassageModal({ passage, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: passage?.title ?? '',
    language: passage?.language ?? 'en',
    keyboardLayout: passage?.keyboardLayout ?? 'QWERTY',
    durationSeconds: passage?.durationSeconds ?? 600,
    minWordCount: passage?.minWordCount ?? 200,
    qualifyingNetWpm: passage?.qualifyingNetWpm ?? 35,
    testId: passage?.testId ?? '',
    allowBackspace: passage?.allowBackspace ?? true,
    allowCopyPaste: passage?.allowCopyPaste ?? false,
    allowAutocomplete: passage?.allowAutocomplete ?? false,
    active: passage?.active ?? true,
    passageText: passage?.passageText ?? '',
  })

  const tests = useQuery({ queryKey: ['admin', 'tests', 'typing-picker'], queryFn: () => api('/admin/tests?pageSize=200') })

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        testId: form.testId || null,
        durationSeconds: Number(form.durationSeconds),
        minWordCount: Number(form.minWordCount),
        qualifyingNetWpm: Number(form.qualifyingNetWpm),
      }
      return passage?.id
        ? api(`/admin/typing-passages/${passage.id}`, { method: 'PATCH', body: payload })
        : api('/admin/typing-passages', { method: 'POST', body: payload })
    },
    onSuccess: () => {
      onSaved()
      onClose()
    },
  })

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  return (
    <Modal
      title={passage?.id ? 'Edit Typing Passage' : 'New Typing Passage'}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={save.isPending} onClick={() => save.mutate()}>
            Save Passage
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 block font-semibold text-ink">Title</span>
            <input value={form.title} onChange={set('title')} placeholder="SSC CGL Tier-2 DEST English Passage 1" className={inputCls} />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Language</span>
            <select value={form.language} onChange={set('language')} className={inputCls}>
              <option value="en">English (en)</option>
              <option value="hi">Hindi (hi)</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Keyboard Layout</span>
            <select value={form.keyboardLayout} onChange={set('keyboardLayout')} className={inputCls}>
              <option value="QWERTY">QWERTY</option>
              <option value="INSCRIPT">InScript (Hindi)</option>
              <option value="REMINGTON_GAIL">Remington GAIL (Hindi)</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Duration (Seconds)</span>
            <input type="number" min={30} max={3600} value={form.durationSeconds} onChange={set('durationSeconds')} className={inputCls} />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Qualifying Net WPM</span>
            <input type="number" min={0} max={200} value={form.qualifyingNetWpm} onChange={set('qualifyingNetWpm')} className={inputCls} />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Min Word Count</span>
            <input type="number" min={0} max={5000} value={form.minWordCount} onChange={set('minWordCount')} className={inputCls} />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-ink">Link to Test Series Test (optional)</span>
            <select value={form.testId} onChange={set('testId')} className={inputCls}>
              <option value="">Open / Standalone Practice</option>
              {(tests.data?.items ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-ink">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={form.allowBackspace} onChange={set('allowBackspace')} /> Allow Backspace
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={form.allowCopyPaste} onChange={set('allowCopyPaste')} /> Allow Copy/Paste
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={form.active} onChange={set('active')} /> Active
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block font-semibold text-ink">Passage Text</span>
          <textarea rows={6} value={form.passageText} onChange={set('passageText')} className={inputCls} placeholder="Paste or type the exact English or Unicode Hindi passage…" />
        </label>

        {save.error && <ErrorBox error={save.error} />}
      </div>
    </Modal>
  )
}

export default function TypingPassagesPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const [editing, setEditing] = useState(null)

  const list = useQuery({ queryKey: ['admin', 'typing-passages'], queryFn: () => api('/admin/typing-passages') })

  const del = useMutation({
    mutationFn: (id) => api(`/admin/typing-passages/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Deleted')
      qc.invalidateQueries({ queryKey: ['admin', 'typing-passages'] })
    },
  })

  return (
    <div>
      <PageHeader
        title="Typing Skill Passages"
        subtitle="Manage Hindi & English typing test passages, keyboard layouts, and Series access links."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setEditing({})}>
            New Passage
          </Button>
        }
      />

      <Card bodyClass="p-0">
        {list.isPending ? (
          <div className="p-8 text-center">
            <Spinner />
          </div>
        ) : list.isError ? (
          <ErrorBox error={list.error} />
        ) : !(list.data?.items?.length > 0) ? (
          <Empty title="No typing passages configured" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-3 py-3">Language / Layout</th>
                  <th className="px-3 py-3">Target</th>
                  <th className="px-3 py-3">Access</th>
                  <th className="px-3 py-3">Attempts</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data.items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-ink">{p.title}</td>
                    <td className="px-3 py-3 text-xs">
                      <Badge>{p.language.toUpperCase()}</Badge> <span className="ml-1 font-medium text-slate-600">{p.keyboardLayout}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      {Math.round(p.durationSeconds / 60)}m · ≥{p.qualifyingNetWpm} WPM
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{p.test?.title ?? 'Open Practice'}</td>
                    <td className="px-3 py-3 text-xs font-semibold">{p._count?.attempts ?? 0}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <Button size="sm" onClick={() => setEditing(p)}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          icon={Trash2}
                          onClick={async () => {
                            if (await confirm({ title: 'Delete typing passage?', message: p.title, confirmLabel: 'Delete', danger: true })) {
                              del.mutate(p.id)
                            }
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing !== null && (
        <PassageModal
          passage={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast('Typing passage saved')
            qc.invalidateQueries({ queryKey: ['admin', 'typing-passages'] })
          }}
        />
      )}
    </div>
  )
}
