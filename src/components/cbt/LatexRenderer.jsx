import { useMemo } from 'react'
import katex from 'katex'

/**
 * Safely renders LaTeX formulas via KaTeX (trust=false disables arbitrary macros/URLs/scripts).
 */
export default function LatexRenderer({ value, display = false, className = '' }) {
  const html = useMemo(() => {
    if (!value) return ''
    try {
      return katex.renderToString(String(value), {
        displayMode: Boolean(display),
        throwOnError: false,
        strict: false,
        trust: false,
      })
    } catch {
      return null
    }
  }, [value, display])

  if (html === null) {
    return <code className={`rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-700 ${className}`}>{value}</code>
  }

  const Tag = display ? 'div' : 'span'
  return <Tag className={`katex-wrap ${display ? 'my-2 overflow-x-auto py-1' : 'inline-block align-middle'} ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
}
