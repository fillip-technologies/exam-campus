import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Archive, ArrowDown, ArrowUp, Copy, ExternalLink, Link2, Plus, Search, Send, Unlink } from 'lucide-react'
import { tbApi, useTbMutation, useTestsList } from '../../api/testBuilder'
import { Badge, Button, Empty, ErrorBox, Spinner, StatusBadge, inputCls, useToast } from '../../ui'

const TEST_KINDS = ['FULL_LENGTH', 'SECTIONAL', 'SUBJECT', 'CHAPTER', 'TOPIC', 'PYQ', 'MINI_MOCK', 'DAILY_PRACTICE', 'WEEKLY', 'FREE', 'CUSTOM', 'TYPING']

const LANG_NAME_TO_CODE = {
  en: 'en',
  english: 'en',
  hi: 'hi',
  hindi: 'hi',
  bn: 'bn',
  bengali: 'bn',
  te: 'te',
  telugu: 'te',
  ta: 'ta',
  tamil: 'ta',
  mr: 'mr',
  marathi: 'mr',
  gu: 'gu',
  gujarati: 'gu',
  kn: 'kn',
  kannada: 'kn',
  ml: 'ml',
  malayalam: 'ml',
  pa: 'pa',
  punjabi: 'pa',
  or: 'or',
  odia: 'or',
  ur: 'ur',
  urdu: 'ur',
}

function toLangCodes(langs) {
  if (!Array.isArray(langs) || langs.length === 0) return ['en', 'hi']
  const mapped = [...new Set(langs.map((l) => LANG_NAME_TO_CODE[String(l).trim().toLowerCase()]).filter(Boolean))]
  return mapped.length ? mapped : ['en', 'hi']
}

/**
 * Embedded inside the existing TestSeries edit page ("Tests" tab).
 * Lets admins create new tests, search & link existing test papers, reorder, duplicate, publish/archive, or unlink tests.
 */
export default function SeriesTestsPanel({ seriesId, series }) {
  const navigate = useNavigate()
  const toast = useToast()
  const list = useTestsList({ seriesId, pageSize: 200 })
  const [quickTitle, setQuickTitle] = useState('')
  const [quickKind, setQuickKind] = useState(series?.subjectId && !series?.examId ? 'SUBJECT' : 'FULL_LENGTH')

  const [existingQuery, setExistingQuery] = useState('')
  const [onlyUnassigned, setOnlyUnassigned] = useState(false)
  const existingList = useTestsList({ q: existingQuery.trim() || undefined, pageSize: 50 })

  const create = useTbMutation(
    () =>
      tbApi.createTest({
        seriesId,
        examId: series?.examId ?? null,
        title: quickTitle.trim(),
        kind: quickKind,
        language: toLangCodes(series?.languages),
        durationMinutes: 60,
        totalMarks: 100,
        shuffleQuestions: true,
        shuffleOptions: true,
        attemptLimit: series?.defaultAttemptLimit ?? null,
        resultPolicy: series?.defaultResultPolicy ?? 'IMMEDIATE',
        solutionPolicy: series?.defaultSolutionPolicy ?? 'IMMEDIATE',
      }),
    {
      onSuccess: (created) => {
        toast('Test created & added to series')
        setQuickTitle('')
        navigate(`/admin/tests/${created.id}?back=${encodeURIComponent(`/admin/r/series/${seriesId}?tab=tests`)}`)
      },
      onError: (err) => toast(err?.message ?? 'Could not create test', 'error'),
    },
  )

  const attachExisting = useTbMutation((testId) => tbApi.updateTest(testId, { seriesId }), {
    onSuccess: () => toast('Existing test linked to this series'),
    onError: (err) => toast(err?.message ?? 'Could not link existing test', 'error'),
  })

  const detachTest = useTbMutation((testId) => tbApi.updateTest(testId, { seriesId: null }), {
    onSuccess: () => toast('Test removed from this series'),
    onError: (err) => toast(err?.message ?? 'Could not remove test from series', 'error'),
  })

  const duplicate = useTbMutation((id) => tbApi.duplicateTest(id), { onSuccess: () => toast('Test duplicated') })
  const reorder = useTbMutation((ids) => tbApi.reorderTests(ids), { onSuccess: () => toast('Order updated') })
  const publish = useTbMutation((id) => tbApi.publishTest(id), {
    onSuccess: () => toast('Test published & version frozen'),
    onError: (err) => toast(err?.message ?? 'Fix test validation errors before publishing', 'error'),
  })
  const archive = useTbMutation((id) => tbApi.archiveTest(id), { onSuccess: () => toast('Test archived') })

  const items = list.data?.items ?? []
  const existingCandidates = (existingList.data?.items ?? []).filter((t) => {
    if (t.seriesId === seriesId) return false
    if (onlyUnassigned && t.seriesId) return false
    return true
  })

  const move = (idx, delta) => {
    const next = [...items]
    ;[next[idx], next[idx + delta]] = [next[idx + delta], next[idx]]
    reorder.mutate(next.map((t) => t.id))
  }

  return (
    <div className="space-y-4">
      {/* Option 1: Create Brand New Test & Open Builder */}
      <div className="flex flex-wrap items-end gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
        <div className="min-w-56 flex-1">
          <label className="mb-1 block text-xs font-semibold text-ink">Create New Test in this Series</label>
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
          Create &amp; Build
        </Button>
      </div>

      {/* Option 2: Search & Attach Existing Tests from "Tests & Exam Papers" */}
      <div className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-ink">Search &amp; Add Existing Test Paper</p>
            <p className="text-[11px] text-slate-500">Pick any test already created in Tests &amp; Exam Papers to include it in this series.</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
            <input type="checkbox" checked={onlyUnassigned} onChange={(e) => setOnlyUnassigned(e.target.checked)} className="size-3.5 accent-primary-600" />
            Unassigned only
          </label>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
          <input
            type="search"
            value={existingQuery}
            onChange={(e) => setExistingQuery(e.target.value)}
            placeholder="Search existing tests by title (e.g. MY SSC CGL Tier-I Mock Test)…"
            className={`${inputCls} pl-9`}
          />
        </div>

        {existingList.isPending ? (
          <p className="py-2 text-xs text-slate-500">Loading existing tests…</p>
        ) : existingList.isError ? (
          <ErrorBox error={existingList.error} />
        ) : existingCandidates.length === 0 ? (
          <p className="rounded bg-slate-50 px-3 py-2 text-xs text-slate-500">
            {existingQuery.trim() ? 'No matching test papers found outside this series.' : 'All matching tests are already in this series.'}
          </p>
        ) : (
          <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded border border-slate-200">
            {existingCandidates.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">
                    {t.title}
                    {t.isFree && (
                      <span className="ml-1.5">
                        <Badge tone="PUBLISHED">FREE</Badge>
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {t.series?.title ? `Currently in: ${t.series.title}` : t.exam?.name ? `Exam: ${t.exam.name}` : 'Standalone'} · {t.kind.replace('_', ' ')} · {t._count?.questions ?? 0} Qs · {t.durationMinutes}m
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={t.status} />
                  <Button
                    size="sm"
                    icon={Link2}
                    busy={attachExisting.isPending && attachExisting.variables === t.id}
                    onClick={() => attachExisting.mutate(t.id)}
                  >
                    Add to Series
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(create.error || attachExisting.error || detachTest.error || publish.error) && (
        <ErrorBox error={create.error || attachExisting.error || detachTest.error || publish.error} />
      )}

      {/* Tests currently inside this Series */}
      {list.isPending ? (
        <Spinner />
      ) : list.isError ? (
        <ErrorBox error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <Empty>No tests in this Test Series yet. Create a new test or add an existing test above.</Empty>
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
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Remove from Series (keep test)"
                        disabled={detachTest.isPending}
                        onClick={() => detachTest.mutate(t.id)}
                        aria-label="Remove from Series"
                      >
                        <Unlink className="size-3.5 text-amber-600" />
                      </Button>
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
