import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, Upload } from 'lucide-react'
import { qbApi, useImportHistory, useQbMutation } from '../../api/questionBank'
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, useToast } from '../../ui'

const TEMPLATES = [
  ['english_mcq', 'English MCQ'],
  ['hindi_mcq', 'Hindi MCQ'],
  ['bilingual_mcq', 'Bilingual MCQ'],
  ['mcq_multi', 'Multiple Choice'],
  ['numeric', 'Numerical'],
  ['descriptive', 'Descriptive'],
  ['pyq', 'Previous Year Qs'],
]

export default function QuestionBulkImportPage() {
  const toast = useToast()
  const fileRef = useRef(null)
  const [file, setFile] = useState(null)
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [previewData, setPreviewData] = useState(null)
  const history = useImportHistory()

  const preview = useQbMutation((f) => qbApi.previewImport(f), {
    onSuccess: (data) => setPreviewData(data),
    onError: (err) => toast(err?.message ?? 'Could not parse file', 'error'),
  })

  const commit = useQbMutation(() => qbApi.commitImport(file, skipDuplicates), {
    onSuccess: (res) => {
      toast(`Imported ${res.batch?.successRows ?? 0} questions`)
      setPreviewData(res)
    },
    onError: (err) => toast(err?.message ?? 'Import rejected', 'error'),
  })

  const downloadErrorsCsv = () => {
    const bad = (previewData?.rows ?? []).filter((r) => !r.valid)
    const lines = ['rowNumber,errors', ...bad.map((r) => `${r.rowNumber},"${r.errors.join('; ').replace(/"/g, '""')}"`)]
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    Object.assign(document.createElement('a'), { href: url, download: 'import-errors.csv' }).click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Bulk Question Import (Excel / CSV)" subtitle="Download templates, preview row-level validation & duplicate checks, and import transactionally.">
        <Link to="/admin/questions" className="mb-1 inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
          <ArrowLeft className="size-4" /> Question Bank
        </Link>
      </PageHeader>

      <Card title="1. Download Official Templates" bodyClass="p-4 flex flex-wrap gap-2">
        {TEMPLATES.map(([kind, label]) => (
          <Button key={kind} size="sm" icon={Download} onClick={() => qbApi.downloadTemplate(kind, 'xlsx')}>
            {label} (.xlsx)
          </Button>
        ))}
      </Card>

      <Card title="2. Upload & Validate (.xlsx or .csv)" bodyClass="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              setFile(f)
              setPreviewData(null)
              if (f) preview.mutate(f)
            }}
            className="text-sm"
          />
          <label className="inline-flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
            Skip duplicate questions automatically
          </label>
        </div>

        {(preview.isPending || commit.isPending) && <Spinner label="Validating spreadsheet…" />}
        {preview.error && <ErrorBox error={preview.error} />}
        {commit.error && <ErrorBox error={commit.error} />}

        {previewData && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Badge tone="IN_PROGRESS">Total: {previewData.totalRows}</Badge>
              <Badge tone="PUBLISHED">Valid new: {previewData.validRows}</Badge>
              <Badge tone="COMING_SOON">Duplicates: {previewData.duplicateRows}</Badge>
              <Badge tone={previewData.invalidRows > 0 ? 'ARCHIVED' : 'PUBLISHED'}>Invalid: {previewData.invalidRows}</Badge>
            </div>

            {previewData.invalidRows > 0 && (
              <div className="flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="size-4" /> Fix invalid rows before committing — invalid rows are never silently skipped.
                </span>
                <Button size="sm" icon={Download} onClick={downloadErrorsCsv}>
                  Download Error CSV
                </Button>
              </div>
            )}

            <div className="max-h-80 overflow-auto rounded-md border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-bold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Question (EN / HI)</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewData.rows.slice(0, 100).map((r) => (
                    <tr key={r.rowNumber} className={!r.valid ? 'bg-red-50/50' : r.duplicateOfId ? 'bg-amber-50/40' : ''}>
                      <td className="px-3 py-2 font-mono">{r.rowNumber}</td>
                      <td className="px-3 py-2">{r.raw.type || 'MCQ_SINGLE'}</td>
                      <td className="max-w-md truncate px-3 py-2">{r.raw.english_question || r.raw.hindi_question || r.raw.image_url}</td>
                      <td className="px-3 py-2">
                        {!r.valid ? (
                          <span className="font-semibold text-red-700">{r.errors.join('; ')}</span>
                        ) : r.duplicateOfId ? (
                          <span className="text-amber-700">Duplicate of {r.duplicateOfId}</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="size-3.5" /> Ready
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!previewData.committed && (
              <Button variant="primary" icon={Upload} disabled={!file || previewData.invalidRows > 0 || commit.isPending} onClick={() => commit.mutate()}>
                Commit {skipDuplicates ? previewData.validRows : previewData.totalRows} Questions
              </Button>
            )}
          </div>
        )}
      </Card>

      <Card title="3. Import History" bodyClass="p-4">
        {history.isPending ? (
          <Spinner />
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {(history.data?.items ?? []).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <strong>{b.filename}</strong> ({b.format.toUpperCase()}) — {b.successRows}/{b.totalRows} imported
                </span>
                <span className="text-xs text-slate-500">{new Date(b.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
