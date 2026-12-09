import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import ContentBlockRenderer from './ContentBlockRenderer'

/**
 * Shared CBT Question Preview card: matches the real CBT layout for Admin preview & Phase 4 engine.
 */
export default function QuestionPreviewCard({ question, showAnswerKey = true, showSolutionDefault = false }) {
  const [lang, setLang] = useState('bilingual')
  const [showSolution, setShowSolution] = useState(showSolutionDefault)

  if (!question) return null
  const options = question.options ?? []

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
          <span className="rounded bg-primary-100 px-2 py-0.5 text-primary-800">{question.type?.replace('_', ' ')}</span>
          {question.defaultMarks != null && <span className="text-emerald-700">+{question.defaultMarks}</span>}
          {Number(question.defaultNegativeMarks) > 0 && <span className="text-red-700">-{question.defaultNegativeMarks}</span>}
          {question.difficulty && <span>Difficulty: {question.difficulty}/5</span>}
        </div>
        <div role="group" aria-label="Preview language" className="flex gap-1 rounded bg-white p-0.5 ring-1 ring-inset ring-slate-200">
          {[
            ['en', 'EN'],
            ['hi', 'HI'],
            ['bilingual', 'Both'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setLang(k)}
              className={`rounded px-2 py-0.5 text-xs font-semibold ${lang === k ? 'bg-primary-600 text-white' : 'text-slate-600 hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4 p-4">
        {question.passage?.content && (
          <div className="rounded-md border border-primary-200 bg-primary-50/40 p-3">
            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary-800">{question.passage.title || 'Comprehension Passage'}</p>
            <ContentBlockRenderer content={question.passage.content} language={lang} />
          </div>
        )}

        <ContentBlockRenderer content={question.body} language={lang} />

        {options.length > 0 && (
          <ul className="space-y-2">
            {options.map((o, idx) => (
              <li
                key={o.id ?? idx}
                className={`flex items-start gap-3 rounded-md border p-3 ${
                  showAnswerKey && o.isCorrect ? 'border-emerald-300 bg-emerald-50/60' : 'border-slate-200 bg-white'
                }`}
              >
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                  {o.code ?? String.fromCharCode(65 + idx)}
                </span>
                <div className="min-w-0 flex-1">
                  <ContentBlockRenderer content={o.body} language={lang} inline />
                </div>
                {showAnswerKey && o.isCorrect && <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="Correct option" />}
              </li>
            ))}
          </ul>
        )}

        {showAnswerKey && question.type === 'NUMERIC' && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <strong>Answer:</strong>{' '}
            {question.numericAnswer != null ? question.numericAnswer : `${question.numericMin ?? '?'} – ${question.numericMax ?? '?'}`}
            {Number(question.numericTolerance) > 0 && ` (±${question.numericTolerance})`}
          </div>
        )}

        {showAnswerKey && question.type === 'FILL_BLANK' && question.acceptedAnswers?.acceptedAnswers?.length > 0 && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <strong>Accepted:</strong> {question.acceptedAnswers.acceptedAnswers.join(' | ')}
          </div>
        )}

        {showAnswerKey && question.type === 'DESCRIPTIVE' && question.rubric && (
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            {question.rubric.wordLimit && <span className="mr-3">Word limit: {question.rubric.wordLimit}</span>}
            {question.rubric.rubricNotes && <span>Rubric: {question.rubric.rubricNotes}</span>}
          </div>
        )}

        {question.explanation && (
          <div className="border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setShowSolution((s) => !s)} className="text-xs font-bold text-primary-700 hover:underline">
              {showSolution ? 'Hide detailed solution' : 'Show detailed solution'}
            </button>
            {showSolution && (
              <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                <ContentBlockRenderer content={question.explanation} language={lang} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
