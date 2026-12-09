import { useState } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, List, Plus, Sigma, Table, Trash2, Type } from 'lucide-react'
import { Button, Modal, inputCls } from '../ui'
import MediaLibrary from './MediaLibrary'
import MathEditorModal from './MathEditorModal'

const EMPTY_DOC = { schemaVersion: 1, translations: { en: [], hi: [] }, commonBlocks: [] }

function ensureDoc(value) {
  if (!value || typeof value !== 'object') return structuredClone(EMPTY_DOC)
  return {
    schemaVersion: 1,
    translations: { ...(value.translations ?? {}) },
    commonBlocks: [...(value.commonBlocks ?? [])],
  }
}

function BlockRowEditor({ block, onChange, onMove, onRemove, isFirst, isLast, onOpenMath, onOpenMedia, lang }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="rounded bg-slate-100 px-2 py-0.5 text-[0.68rem] font-bold uppercase text-slate-600">{block.type}</span>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" disabled={isFirst} onClick={() => onMove(-1)} aria-label="Move block up">
            <ArrowUp className="size-3.5" />
          </Button>
          <Button size="icon" variant="ghost" disabled={isLast} onClick={() => onMove(1)} aria-label="Move block down">
            <ArrowDown className="size-3.5" />
          </Button>
          <Button size="icon" variant="dangerGhost" onClick={onRemove} aria-label="Delete block">
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {(block.type === 'text' || block.type === 'rich_text' || block.type === 'passage') && (
        <div className="space-y-2">
          {block.type === 'passage' && (
            <input value={block.title ?? ''} onChange={(e) => onChange({ ...block, title: e.target.value })} placeholder="Passage heading (optional)" className={inputCls} />
          )}
          <textarea
            lang={lang}
            rows={block.type === 'passage' ? 4 : 2}
            value={block.value ?? ''}
            onChange={(e) => onChange({ ...block, value: e.target.value })}
            placeholder={lang === 'hi' ? 'यहाँ हिंदी यूनिकोड टेक्स्ट लिखें या पेस्ट करें…' : 'Enter text…'}
            className={inputCls}
          />
        </div>
      )}

      {block.type === 'latex' && (
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-primary-800">{block.value}</code>
          <Button size="sm" onClick={onOpenMath}>
            Edit Math
          </Button>
        </div>
      )}

      {(block.type === 'image' || block.type === 'diagram') && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {block.url && <img src={block.url} alt={block.alt ?? ''} className="h-16 w-24 shrink-0 rounded border border-slate-200 bg-slate-50 object-contain" />}
          <div className="flex-1 space-y-1.5">
            <div className="flex gap-2">
              <input value={block.url ?? ''} onChange={(e) => onChange({ ...block, url: e.target.value })} placeholder="/uploads/… or https://…" className={inputCls} />
              <Button size="sm" icon={ImagePlus} onClick={onOpenMedia}>
                Media
              </Button>
            </div>
            <input value={block.alt ?? ''} onChange={(e) => onChange({ ...block, alt: e.target.value })} placeholder="Alt description" className={inputCls} />
          </div>
        </div>
      )}

      {block.type === 'list' && (
        <div className="space-y-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input type="checkbox" checked={Boolean(block.ordered)} onChange={(e) => onChange({ ...block, ordered: e.target.checked })} />
            Numbered list
          </label>
          <textarea
            rows={3}
            value={(block.items ?? []).join('\n')}
            onChange={(e) => onChange({ ...block, items: e.target.value.split('\n').filter((x) => x.trim() !== '') })}
            placeholder="One item per line"
            className={inputCls}
          />
        </div>
      )}

      {block.type === 'table' && (
        <div className="space-y-2">
          <input value={block.caption ?? ''} onChange={(e) => onChange({ ...block, caption: e.target.value })} placeholder="Table caption (optional)" className={inputCls} />
          <input
            value={(block.headers ?? []).join(' | ')}
            onChange={(e) => onChange({ ...block, headers: e.target.value.split('|').map((s) => s.trim()) })}
            placeholder="Headers separated by | (e.g. Year | Sales | Profit)"
            className={inputCls}
          />
          <textarea
            rows={3}
            value={(block.rows ?? []).map((r) => r.join(' | ')).join('\n')}
            onChange={(e) =>
              onChange({
                ...block,
                rows: e.target.value
                  .split('\n')
                  .filter((l) => l.trim() !== '')
                  .map((l) => l.split('|').map((c) => c.trim())),
              })
            }
            placeholder="Rows separated by newline, cells by |"
            className={inputCls}
          />
        </div>
      )}
    </div>
  )
}

/**
 * Reusable bilingual / multilingual block editor for Question body, Options, Passages & Solutions.
 */
export default function MultilingualBlocksEditor({ label, value, onChange, compact = false }) {
  const doc = ensureDoc(value)
  const [activeTab, setActiveTab] = useState('en')
  const [extraLang, setExtraLang] = useState('')
  const [mathTarget, setMathTarget] = useState(null)
  const [mediaTarget, setMediaTarget] = useState(null)

  const langKeys = ['en', 'hi', ...Object.keys(doc.translations).filter((k) => k !== 'en' && k !== 'hi')]

  const currentBlocks = activeTab === 'common' ? doc.commonBlocks : (doc.translations[activeTab] ?? [])

  const updateBlocks = (nextBlocks) => {
    const next = ensureDoc(doc)
    if (activeTab === 'common') next.commonBlocks = nextBlocks
    else next.translations[activeTab] = nextBlocks
    onChange(next)
  }

  const addBlock = (block) => updateBlocks([...currentBlocks, block])

  const moveBlock = (idx, delta) => {
    const next = [...currentBlocks]
    ;[next[idx], next[idx + delta]] = [next[idx + delta], next[idx]]
    updateBlocks(next)
  }

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label && <span className="text-sm font-semibold text-ink">{label}</span>}
        <div className="flex flex-wrap items-center gap-1">
          {langKeys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setActiveTab(k)}
              className={`rounded px-2.5 py-1 text-xs font-bold uppercase ${activeTab === k ? 'bg-primary-600 text-white' : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-ink'}`}
            >
              {k === 'en' ? 'English' : k === 'hi' ? 'Hindi (हिन्दी)' : k}
              {(doc.translations[k]?.length ?? 0) > 0 && ` (${doc.translations[k].length})`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setActiveTab('common')}
            className={`rounded px-2.5 py-1 text-xs font-bold ${activeTab === 'common' ? 'bg-primary-600 text-white' : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:text-ink'}`}
          >
            Common Diagram/Image{doc.commonBlocks.length > 0 ? ` (${doc.commonBlocks.length})` : ''}
          </button>
          {!compact && (
            <div className="ml-1 flex items-center gap-1">
              <input
                value={extraLang}
                onChange={(e) => setExtraLang(e.target.value.toLowerCase())}
                placeholder="+ lang (bn, mr)"
                className="h-7 w-24 rounded bg-white px-2 text-xs ring-1 ring-inset ring-slate-200"
              />
              <Button
                size="sm"
                disabled={!extraLang.trim()}
                onClick={() => {
                  const code = extraLang.trim()
                  if (!doc.translations[code]) {
                    const next = ensureDoc(doc)
                    next.translations[code] = []
                    onChange(next)
                  }
                  setActiveTab(code)
                  setExtraLang('')
                }}
              >
                Add
              </Button>
            </div>
          )}
        </div>
      </div>

      {activeTab === 'hi' && (
        <p className="text-xs text-slate-500">
          Use Unicode Devanagari (OS Hindi keyboard / InScript / phonetic IME). Do not paste legacy Kruti Dev font encoding directly.
        </p>
      )}

      <div className="space-y-2">
        {currentBlocks.map((b, idx) => (
          <BlockRowEditor
            key={idx}
            block={b}
            lang={activeTab === 'common' ? 'en' : activeTab}
            isFirst={idx === 0}
            isLast={idx === currentBlocks.length - 1}
            onMove={(d) => moveBlock(idx, d)}
            onRemove={() => updateBlocks(currentBlocks.filter((_, i) => i !== idx))}
            onChange={(updated) => updateBlocks(currentBlocks.map((x, i) => (i === idx ? updated : x)))}
            onOpenMath={() => setMathTarget({ index: idx, block: b })}
            onOpenMedia={() => setMediaTarget({ index: idx, block: b })}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        <Button size="sm" icon={Type} onClick={() => addBlock({ type: 'text', value: '' })}>
          Text
        </Button>
        <Button size="sm" icon={Sigma} onClick={() => setMathTarget({ index: null, block: null })}>
          Math Formula
        </Button>
        <Button size="sm" icon={ImagePlus} onClick={() => setMediaTarget({ index: null, block: null })}>
          Image (JPG/PNG)
        </Button>
        {!compact && (
          <>
            <Button size="sm" icon={Table} onClick={() => addBlock({ type: 'table', headers: ['Col 1', 'Col 2'], rows: [['', '']] })}>
              Table
            </Button>
            <Button size="sm" icon={List} onClick={() => addBlock({ type: 'list', ordered: false, items: [''] })}>
              List
            </Button>
          </>
        )}
      </div>

      {mathTarget && (
        <MathEditorModal
          initialValue={mathTarget.block?.value ?? ''}
          initialDisplay={Boolean(mathTarget.block?.display)}
          onClose={() => setMathTarget(null)}
          onInsert={(block) => {
            if (mathTarget.index == null) addBlock(block)
            else updateBlocks(currentBlocks.map((x, i) => (i === mathTarget.index ? block : x)))
          }}
        />
      )}

      {mediaTarget && (
        <Modal title="Pick Question / Option Image (Media Library)" size="lg" onClose={() => setMediaTarget(null)}>
          <MediaLibrary
            onPick={(asset) => {
              const imgBlock = { type: 'image', mediaId: asset.id, url: asset.url, alt: asset.alt ?? '', width: asset.width ?? undefined, height: asset.height ?? undefined }
              if (mediaTarget.index == null) addBlock(imgBlock)
              else updateBlocks(currentBlocks.map((x, i) => (i === mediaTarget.index ? imgBlock : x)))
              setMediaTarget(null)
            }}
          />
        </Modal>
      )}
    </div>
  )
}
