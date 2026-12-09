import { useState } from 'react'
import { X, ZoomIn } from 'lucide-react'
import LatexRenderer from './LatexRenderer'

const safeMediaUrl = (url) => (typeof url === 'string' && /^(\/|https?:\/\/)/i.test(url.trim()) ? url.trim() : '')

/** Normalizes legacy {"en":"...","hi":"..."} or schemaVersion:1 into ordered blocks. */
export function normalizeContent(raw) {
  if (!raw) return { schemaVersion: 1, translations: {}, commonBlocks: [] }
  if (typeof raw === 'string') return { schemaVersion: 1, translations: { en: [{ type: 'text', value: raw }] }, commonBlocks: [] }
  if (raw.schemaVersion === 1 && raw.translations) return raw
  const translations = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && v.trim()) translations[k] = [{ type: 'text', value: v.trim() }]
    else if (Array.isArray(v)) translations[k] = v
  }
  return { schemaVersion: 1, translations, commonBlocks: [] }
}

export function ImageZoomModal({ src, alt, onClose }) {
  if (!src) return null
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/85 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Image viewer">
      <button type="button" onClick={onClose} aria-label="Close image viewer" className="fixed right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25">
        <X className="size-5" />
      </button>
      <img src={src} alt={alt ?? ''} onClick={(e) => e.stopPropagation()} className="max-h-[90vh] max-w-[95vw] rounded bg-white object-contain p-2 shadow-2xl" />
    </div>
  )
}

export function BlockItem({ block, onZoom }) {
  if (!block) return null
  switch (block.type) {
    case 'text':
      return <p className="whitespace-pre-wrap leading-relaxed text-ink">{block.value}</p>
    case 'rich_text':
      return <div className="whitespace-pre-wrap leading-relaxed text-ink">{block.value}</div>
    case 'latex':
      return <LatexRenderer value={block.value} display={block.display} />
    case 'image':
    case 'diagram': {
      const safeSrc = safeMediaUrl(block.url)
      if (!safeSrc) return null
      return (
        <figure className="my-2 inline-block max-w-full">
          <div className="group relative inline-block overflow-hidden rounded-md border border-slate-200 bg-white">
            <img src={safeSrc} alt={block.alt ?? ''} loading="lazy" className="max-h-80 w-auto max-w-full object-contain" />
            {onZoom && (
              <button
                type="button"
                onClick={() => onZoom({ src: safeSrc, alt: block.alt })}
                aria-label="Zoom image"
                className="absolute bottom-2 right-2 rounded bg-slate-900/70 p-1.5 text-white opacity-90 hover:bg-slate-900"
              >
                <ZoomIn className="size-4" />
              </button>
            )}
          </div>
          {block.alt && <figcaption className="mt-1 text-xs text-slate-500">{block.alt}</figcaption>}
        </figure>
      )
    }
    case 'passage':
      return (
        <div className="my-2 rounded-md border-l-4 border-primary-500 bg-primary-50/50 p-3 text-sm leading-relaxed text-ink">
          {block.title && <p className="mb-1 font-semibold text-primary-900">{block.title}</p>}
          <p className="whitespace-pre-wrap">{block.value}</p>
        </div>
      )
    case 'table':
      return (
        <div className="my-2 overflow-x-auto rounded-md border border-slate-200">
          {block.caption && <p className="border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">{block.caption}</p>}
          <table className="w-full text-left text-sm">
            {block.headers?.length > 0 && (
              <thead className="bg-slate-50 text-xs font-semibold text-slate-700">
                <tr>
                  {block.headers.map((h, i) => (
                    <th key={i} className="border-b border-slate-200 px-3 py-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-slate-100">
              {(block.rows ?? []).map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-3 py-1.5 text-ink">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'list': {
      const ListTag = block.ordered ? 'ol' : 'ul'
      return (
        <ListTag className={`my-1 space-y-1 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'} text-ink`}>
          {(block.items ?? []).map((it, idx) => (
            <li key={idx}>{it}</li>
          ))}
        </ListTag>
      )
    }
    default:
      return null
  }
}

/**
 * Renders multilingual ContentBlocks for English, Hindi, or Bilingual display.
 * Inline text and latex flow smoothly together; blocks stack cleanly.
 */
export default function ContentBlockRenderer({ content, language = 'en', inline = false }) {
  const [zoomed, setZoomed] = useState(null)
  const doc = normalizeContent(content)
  const available = Object.keys(doc.translations)
  const langsToRender =
    language === 'bilingual'
      ? ['en', 'hi', ...available.filter((l) => l !== 'en' && l !== 'hi')].filter((l, i, arr) => available.includes(l) && arr.indexOf(l) === i)
      : available.includes(language)
        ? [language]
        : available.slice(0, 1)

  const renderBlocks = (blocks) => {
    const allInline = inline || (blocks.length > 0 && blocks.every((b) => b.type === 'text' || b.type === 'latex'))
    if (allInline && blocks.some((b) => b.type === 'latex')) {
      return (
        <div className="flex flex-wrap items-center gap-1.5 leading-relaxed text-ink">
          {blocks.map((b, i) =>
            b.type === 'latex' ? (
              <LatexRenderer key={i} value={b.value} display={b.display} />
            ) : (
              <span key={i} className="whitespace-pre-wrap">
                {b.value}
              </span>
            ),
          )}
        </div>
      )
    }
    return (
      <div className="space-y-2">
        {blocks.map((b, i) => (
          <BlockItem key={i} block={b} onZoom={setZoomed} />
        ))}
      </div>
    )
  }

  // If inline (e.g. inside an Answer Option) and Bilingual (BOTH): avoid bloated stacked gray cards; deduplicate identical numeric/symbol options.
  if (inline && langsToRender.length > 1) {
    const serialized = langsToRender.map((l) => JSON.stringify(doc.translations[l] ?? []))
    const allIdentical = serialized.every((s) => s === serialized[0])
    if (allIdentical) {
      return (
        <div className="space-y-1">
          {renderBlocks(doc.translations[langsToRender[0]] ?? [])}
          {doc.commonBlocks?.length > 0 && <div className="pt-1">{renderBlocks(doc.commonBlocks)}</div>}
          <ImageZoomModal src={zoomed?.src} alt={zoomed?.alt} onClose={() => setZoomed(null)} />
        </div>
      )
    }
    return (
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        {langsToRender.map((lang, idx) => (
          <div key={lang} lang={lang} className={`flex items-baseline gap-1.5 ${idx > 0 ? 'border-l border-slate-300 pl-3' : ''}`}>
            <span className="text-[0.65rem] font-bold uppercase text-slate-400">{lang}</span>
            <div>{renderBlocks(doc.translations[lang] ?? [])}</div>
          </div>
        ))}
        {doc.commonBlocks?.length > 0 && <div className="w-full pt-1">{renderBlocks(doc.commonBlocks)}</div>}
        <ImageZoomModal src={zoomed?.src} alt={zoomed?.alt} onClose={() => setZoomed(null)} />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {langsToRender.map((lang) => (
        <div key={lang} lang={lang} className={langsToRender.length > 1 ? 'rounded-md border border-slate-100 bg-slate-50/60 p-2.5' : ''}>
          {langsToRender.length > 1 && <span className="mb-1 inline-block text-[0.65rem] font-bold uppercase tracking-wider text-slate-400">{lang}</span>}
          {renderBlocks(doc.translations[lang] ?? [])}
        </div>
      ))}
      {doc.commonBlocks?.length > 0 && <div className="pt-1">{renderBlocks(doc.commonBlocks)}</div>}
      <ImageZoomModal src={zoomed?.src} alt={zoomed?.alt} onClose={() => setZoomed(null)} />
    </div>
  )
}
