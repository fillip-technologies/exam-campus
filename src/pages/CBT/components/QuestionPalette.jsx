
import { useEffect, useRef, useState } from 'react'

const PALETTE_THEME = {
  NOT_VISITED: {
    cls: 'cbt-classic-btn cbt-classic-white rounded border',
    style: {
      backgroundColor: '#ffffff',
      borderColor: '#cbd5e1',
      color: '#1e293b',
    },
  },

  NOT_ANSWERED: {
    cls: 'cbt-classic-btn rounded-t-[3px] rounded-b-[9px] border text-white',
    style: {
      backgroundColor: '#dc2626',
      borderColor: '#b91c1c',
      color: '#ffffff',
    },
  },

  ANSWERED: {
    cls: 'cbt-classic-btn rounded-t-[9px] rounded-b-[3px] border text-white',
    style: {
      backgroundColor: '#16a34a',
      borderColor: '#15803d',
      color: '#ffffff',
    },
  },

  MARKED_REVIEW: {
    cls: 'cbt-classic-btn rounded-t-[3px] rounded-b-[9px] border text-white',
    style: {
      backgroundColor: '#eab308',
      borderColor: '#ca8a04',
      color: '#422006',
    },
  },

  ANSWERED_MARKED: {
    cls: 'cbt-classic-btn rounded-t-[9px] rounded-b-[3px] border text-white',
    style: {
      backgroundColor: '#7c3aed',
      borderColor: '#6d28d9',
      color: '#ffffff',
    },
  },
}

export default function QuestionPalette({
  questions = [],
  sections = [],
  answersMap = {},
  activeQuestionId,
  activeSectionKey,
  onSelect,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL')

  const scrollContainerRef = useRef(null)
  const sectionRefs = useRef({})
  const btnRefs = useRef({})
  const prevSectionRef = useRef(activeSectionKey)

  // Reset filter when switching to a hidden active question
  useEffect(() => {
    if (statusFilter === 'ALL' || !activeQuestionId) return

    const st =
      answersMap[activeQuestionId]?.visitState ?? 'NOT_VISITED'

    if (
      st !== statusFilter &&
      prevSectionRef.current !== activeSectionKey
    ) {
      setStatusFilter('ALL')
    }
  }, [
    activeQuestionId,
    activeSectionKey,
    answersMap,
    statusFilter,
  ])

  // Auto-scroll active section and question
  useEffect(() => {
    const container = scrollContainerRef.current

    const sectionChanged =
      prevSectionRef.current !== activeSectionKey

    prevSectionRef.current = activeSectionKey

    const rafId = requestAnimationFrame(() => {
      if (sectionChanged && activeSectionKey && container) {
        const secEl = sectionRefs.current[activeSectionKey]

        if (secEl) {
          const targetTop = Math.max(0, secEl.offsetTop - 36)

          container.scrollTo({
            top: targetTop,
            behavior: 'smooth',
          })
        }
      }

      const btnEl = activeQuestionId
        ? btnRefs.current[activeQuestionId]
        : null

      if (btnEl) {
        if (!sectionChanged) {
          btnEl.scrollIntoView({
            block: 'nearest',
            behavior: 'smooth',
          })
        }

        btnEl.focus({ preventScroll: true })
      }
    })

    return () => cancelAnimationFrame(rafId)
  }, [activeQuestionId, activeSectionKey, statusFilter])

  // Question status counts
  const counts = {
    NOT_VISITED: 0,
    NOT_ANSWERED: 0,
    ANSWERED: 0,
    MARKED_REVIEW: 0,
    ANSWERED_MARKED: 0,
  }

  const indexedQuestions = questions.map((q, idx) => ({
    ...q,
    displayNumber: idx + 1,
  }))

  for (const q of indexedQuestions) {
    const st =
      answersMap[q.questionId]?.visitState ?? 'NOT_VISITED'

    counts[st] = (counts[st] ?? 0) + 1
  }

  // Status filter
  const matchesFilter = (q) => {
    if (statusFilter === 'ALL') return true

    const st =
      answersMap[q.questionId]?.visitState ?? 'NOT_VISITED'

    return st === statusFilter
  }

  // Section-wise grouping
  const groups = []

  if (sections.length > 0) {
    const seenIds = new Set()

    for (const sec of sections) {
      const secQs = indexedQuestions.filter(
        (q) => q.sectionKey === sec.sectionKey
      )

      if (secQs.length > 0) {
        secQs.forEach((q) => seenIds.add(q.questionId))

        const filtered = secQs.filter(matchesFilter)

        if (filtered.length > 0 || statusFilter === 'ALL') {
          groups.push({
            key: sec.sectionKey,
            title: sec.title,
            isLocked: sec.isLocked,
            allItems: secQs,
            items: filtered,
          })
        }
      }
    }

    const ungrouped = indexedQuestions.filter(
      (q) => !seenIds.has(q.questionId)
    )

    const filteredUngrouped = ungrouped.filter(matchesFilter)

    if (filteredUngrouped.length > 0) {
      groups.push({
        key: 'other',
        title: 'Other Questions',
        isLocked: false,
        allItems: ungrouped,
        items: filteredUngrouped,
      })
    }
  } else {
    const filteredAll = indexedQuestions.filter(matchesFilter)

    groups.push({
      key: 'all',
      title: 'Questions',
      isLocked: false,
      allItems: indexedQuestions,
      items: filteredAll,
    })
  }

  return (
    <div
      ref={scrollContainerRef}
      className="relative min-h-0 flex-1 overflow-y-auto bg-[#e6f0fa] [scrollbar-width:thin] [scrollbar-color:#94a3b8_#dbeafe]"
    >
      {/* Status Legend + Quick Filters */}
      <div className="border-b border-slate-300 bg-white px-2.5 py-2">
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[0.68rem] font-semibold text-slate-700">

          {/* Answered */}
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block size-3.5 shrink-0 rounded-t-[5px] rounded-b-[2px] border"
              style={PALETTE_THEME.ANSWERED.style}
            />
            Answered ({counts.ANSWERED})
          </span>

          {/* Not Answered */}
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block size-3.5 shrink-0 rounded-t-[2px] rounded-b-[5px] border"
              style={PALETTE_THEME.NOT_ANSWERED.style}
            />
            Not Answered ({counts.NOT_ANSWERED})
          </span>

          {/* Not Visited */}
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block size-3.5 shrink-0 rounded border"
              style={PALETTE_THEME.NOT_VISITED.style}
            />
            Not Visited ({counts.NOT_VISITED})
          </span>

          {/* Marked for Review */}
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block size-3.5 shrink-0 rounded-t-[3px] rounded-b-[9px] border"
              style={PALETTE_THEME.MARKED_REVIEW.style}
            />
            Marked for Review ({counts.MARKED_REVIEW})
          </span>

          {/* Answered & Marked - No Tick */}
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block size-3.5 shrink-0 rounded-t-[5px] rounded-b-[2px] border"
              style={PALETTE_THEME.ANSWERED_MARKED.style}
            />
            Answered &amp; Marked ({counts.ANSWERED_MARKED})
          </span>

          {/* Current Active Question */}
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block size-3.5 shrink-0 rounded border border-blue-700"
              style={{ backgroundColor: '#2563eb' }}
            />
            Current Question
          </span>
        </div>

        {/* Quick Filter Pills */}
        <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-100 pt-1.5">
          {[
            {
              id: 'ALL',
              label: `All (${indexedQuestions.length})`,
            },
            {
              id: 'ANSWERED_MARKED',
              label: `Ans+Mark (${counts.ANSWERED_MARKED})`,
            },
            {
              id: 'MARKED_REVIEW',
              label: `Marked (${counts.MARKED_REVIEW})`,
            },
            {
              id: 'NOT_ANSWERED',
              label: `Unans (${counts.NOT_ANSWERED})`,
            },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`cbt-classic-btn rounded border px-1.5 py-0.5 text-[0.63rem] font-bold ${
                statusFilter === f.id
                  ? 'cbt-classic-dark'
                  : 'cbt-classic-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sticky Header */}
      <div className="sticky top-0 z-10 bg-[#2b6cb0] px-3 py-1.5 text-xs font-bold tracking-wide text-white shadow-2xs">
        Choose a Question
      </div>

      {/* Section-wise Question Buttons */}
      <div className="space-y-1 p-1">
        {groups.length === 0 ? (
          <p className="rounded border border-slate-200 bg-white/95 p-3 text-center text-xs text-slate-500">
            No questions match this filter.
          </p>
        ) : (
          groups.map((grp) => {
            const answeredInSec = grp.allItems.filter((q) => {
              const st = answersMap[q.questionId]?.visitState

              return (
                st === 'ANSWERED' ||
                st === 'ANSWERED_MARKED'
              )
            }).length

            const isActiveSec = grp.key === activeSectionKey

            return (
              <div
                key={grp.key}
                ref={(el) => {
                  sectionRefs.current[grp.key] = el
                }}
                className={`overflow-hidden rounded border bg-white shadow-2xs transition ${
                  isActiveSec
                    ? 'border-[#0284c7] ring-1 ring-[#0284c7]/30'
                    : 'border-slate-300'
                }`}
              >
                {/* Section Header */}
                {(groups.length > 1 || sections.length > 0) && (
                  <div
                    className={`flex items-center justify-between border-b px-2.5 py-1 text-[0.66rem] font-extrabold uppercase tracking-wide ${
                      isActiveSec
                        ? 'border-blue-200 bg-[#dbeafe] text-[#1e3a8a]'
                        : 'border-slate-200 bg-[#eff6ff] text-slate-700'
                    }`}
                  >
                    <span className="truncate pr-2">
                      {grp.title}
                    </span>

                    <span className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[0.6rem] font-bold text-slate-700">
                      {answeredInSec}/{grp.allItems.length}
                    </span>
                  </div>
                )}

                {/* Question Numbers */}
                <div className="flex flex-wrap gap-1.5 p-2">
                  {grp.items.map((q) => {
                    const st =
                      answersMap[q.questionId]?.visitState ??
                      'NOT_VISITED'

                    const theme =
                      PALETTE_THEME[st] ??
                      PALETTE_THEME.NOT_VISITED

                    const isActive =
                      q.questionId === activeQuestionId

                    // Answer status takes priority over active blue
                    const isAnswered =
                      st === 'ANSWERED' ||
                      st === 'ANSWERED_MARKED'

                    const isMarked =
                      st === 'MARKED_REVIEW'

                    const showActiveBlue =
                      isActive && !isAnswered && !isMarked

                    return (
                      <button
                        key={q.questionId}
                        ref={(el) => {
                          btnRefs.current[q.questionId] = el
                        }}
                        type="button"
                        disabled={grp.isLocked}
                        style={{
                          ...theme.style,

                          ...(showActiveBlue && {
                            backgroundColor: '#2563eb',
                            color: '#ffffff',
                            borderColor: '#1d4ed8',
                          }),
                        }}
                        onClick={() => onSelect(q.questionId)}
                        className={`relative grid h-7 w-[30px] place-items-center text-[13px] font-bold focus:outline-none ${
                          theme.cls
                        } ${
                          showActiveBlue
                            ? 'ring-2 ring-blue-500 ring-offset-1'
                            : ''
                        } ${
                          grp.isLocked
                            ? 'cursor-not-allowed opacity-50'
                            : 'cursor-pointer'
                        }`}
                      >
                        {q.displayNumber}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
