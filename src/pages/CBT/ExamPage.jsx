import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, BookmarkCheck, Calculator, ChevronLeft, ChevronRight, Clock, Cloud, CloudOff, Grid, Lock, Maximize2, NotebookPen, Send, ShieldAlert } from 'lucide-react'
import { cbtApi, useAttemptState } from '@/api/cbt'
import { LoadError, PageLoader } from '@/components/common/LoadState'
import ContentBlockRenderer from '@/components/cbt/ContentBlockRenderer'
import { useAuth } from '@/context/auth/useAuth'
import AnswerRenderer from './answers/AnswerRenderer'
import CalculatorModal from './components/CalculatorModal'
import QuestionPalette from './components/QuestionPalette'
import RoughPadModal from './components/RoughPadModal'
import { readPendingQueue, useAutosaveQueue } from './hooks/useAutosaveQueue'
import { formatCountdown, useServerTimer } from './hooks/useServerTimer'

const hasSelection = (v) => {
  if (v == null || v === '') return false
  if (Array.isArray(v)) return v.length > 0
  if (typeof v === 'object') {
    if ('text' in v) return Boolean(String(v.text ?? '').trim())
    return Object.keys(v).length > 0
  }
  return true
}

function deriveVisit(selected, markedReview) {
  const ans = hasSelection(selected)
  if (ans && markedReview) return 'ANSWERED_MARKED'
  if (markedReview) return 'MARKED_REVIEW'
  if (ans) return 'ANSWERED'
  return 'NOT_ANSWERED'
}

const proctorKey = (attemptId) => `ec_cbt_proctor_${attemptId}`
const activeQKey = (attemptId) => `ec_cbt_active_q_${attemptId}`

function readProctorState(attemptId) {
  try {
    return JSON.parse(sessionStorage.getItem(proctorKey(attemptId)) ?? 'null')
  } catch {
    return null
  }
}

function writeProctorState(attemptId, state) {
  try {
    if (!state) sessionStorage.removeItem(proctorKey(attemptId))
    else sessionStorage.setItem(proctorKey(attemptId), JSON.stringify(state))
  } catch {
    // ignore storage errors
  }
}

export default function ExamPage() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const query = useAttemptState(attemptId)

  const [answersMap, setAnswersMap] = useState({})
  const [activeQId, setActiveQId] = useState(null)
  const [lang, setLang] = useState('bilingual')
  const [fullscreen, setFullscreen] = useState(() => (typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false))
  const [showCalc, setShowCalc] = useState(false)
  const [showRough, setShowRough] = useState(false)
  const [showMobilePalette, setShowMobilePalette] = useState(false)
  const [summaryModal, setSummaryModal] = useState(null)
  const [timeAlert, setTimeAlert] = useState(null)
  const [proctorWarning, setProctorWarning] = useState(null)
  const [proctorSeconds, setProctorSeconds] = useState(30)
  const [proctorStrikes, setProctorStrikes] = useState(0)
  const [actionError, setActionError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const qStartTimeRef = useRef(Date.now())
  const initializedAttemptRef = useRef(null)
  const warnedMilestonesRef = useRef(new Set())
  const dirtyQuestionsRef = useRef(new Set())
  const sectionStripRef = useRef(null)
  const sectionTabRefs = useRef({})
  const submittingRef = useRef(false)
  const submitFinalRef = useRef(null)
  const violationCountRef = useRef(0)
  const lastViolationAtRef = useRef(0)
  const wasFullscreenRef = useRef(typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false)
  const proctorWarningRef = useRef(null)

  const data = query.data
  const inProgress = data?.attempt?.status === 'IN_PROGRESS'

  // Redirect once attempt is no longer IN_PROGRESS (exiting fullscreen cleanly first)
  useEffect(() => {
    if (data?.attempt?.status && data.attempt.status !== 'IN_PROGRESS') {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {})
      }
      navigate(`/results/${attemptId}`, { replace: true })
    }
  }, [data?.attempt?.status, attemptId, navigate])

  // Initialize answers, first question, default language, and server/session proctoring state ONCE per attemptId
  useEffect(() => {
    if (!data?.attempt?.id) return
    if (initializedAttemptRef.current === data.attempt.id) return
    initializedAttemptRef.current = data.attempt.id

    const hasMultipleLangs = (data.test.languages?.length ?? 0) > 1
    setLang(data.attempt.language === 'bilingual' || hasMultipleLangs ? 'bilingual' : data.attempt.language || 'en')

    const map = {}
    for (const a of data.answers) map[a.questionId] = a
    const queued = readPendingQueue(attemptId)
    for (const [qId, item] of Object.entries(queued)) {
      if (!map[qId] || (item?.revision ?? 0) > (map[qId]?.revision ?? 0)) {
        map[qId] = { ...map[qId], ...item, questionId: qId }
        dirtyQuestionsRef.current.add(qId)
      }
    }
    setAnswersMap(map)
    if (data.questions.length > 0) {
      let restoredQ = null
      try {
        const savedQ = sessionStorage.getItem(activeQKey(attemptId))
        if (savedQ && data.questions.some((q) => q.questionId === savedQ)) restoredQ = savedQ
      } catch {
        // ignore
      }
      setActiveQId(restoredQ ?? data.questions[0].questionId)
    }

    // Reconcile server strike count + pre-refresh proctoring warning (prevents Esc + F5 bypass)
    const serverStrikes = data.attempt.violationCount ?? 0
    const storedProctor = readProctorState(attemptId)
    const effectiveStrikes = Math.max(serverStrikes, storedProctor?.strike ?? 0)
    violationCountRef.current = effectiveStrikes
    setProctorStrikes(effectiveStrikes)

    if (data.attempt.status === 'IN_PROGRESS') {
      if (effectiveStrikes >= 3) {
        writeProctorState(attemptId, null)
        submitFinalRef.current?.(true)
        return
      }
      if (!document.fullscreenElement && (storedProctor?.activeWarning || effectiveStrikes > 0)) {
        const deadlineAt = storedProctor?.deadlineAt && storedProctor.deadlineAt > 0 ? storedProctor.deadlineAt : Date.now() + 30_000
        const warning = {
          strike: Math.min(2, Math.max(1, effectiveStrikes)),
          eventType: 'FULLSCREEN_EXIT',
          message: storedProctor?.message || 'You left fullscreen or reloaded during the exam. Re-enter fullscreen immediately.',
          deadlineAt,
        }
        writeProctorState(attemptId, { ...warning, activeWarning: true })
        proctorWarningRef.current = warning
        setProctorSeconds(Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)))
        setProctorWarning(warning)
      }
    }
  }, [data, attemptId])

  useEffect(() => {
    if (!attemptId || !activeQId) return
    try {
      sessionStorage.setItem(activeQKey(attemptId), activeQId)
    } catch {
      // ignore
    }
  }, [attemptId, activeQId])

  const { stageLocal, enqueueSave, flushAll, syncState, pendingCount } = useAutosaveQueue(attemptId, data?.answers, inProgress)

  const submitFinal = useCallback(
    async (isAuto = false) => {
      if (submittingRef.current) return
      submittingRef.current = true
      setSubmitting(true)
      setActionError(null)
      setProctorWarning(null)
      proctorWarningRef.current = null
      try {
        await flushAll()
        await cbtApi.submitAttempt(attemptId, isAuto)
        dirtyQuestionsRef.current.clear()
        try {
          sessionStorage.removeItem(`ec_cbt_pending_${attemptId}`)
          sessionStorage.removeItem(activeQKey(attemptId))
          writeProctorState(attemptId, null)
        } catch {
          // ignore
        }
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {})
        }
        navigate(`/results/${attemptId}`, { replace: true })
      } catch (err) {
        setActionError(err?.message || 'Unable to submit exam right now. Please check your connection and try again.')
      } finally {
        submittingRef.current = false
        setSubmitting(false)
      }
    },
    [attemptId, flushAll, navigate],
  )
  submitFinalRef.current = submitFinal

  const secondsLeft = useServerTimer({
    serverNow: data?.serverNow,
    expiresAt: data?.attempt?.expiresAt,
    active: inProgress,
    onExpire: () => submitFinal(true),
  })

  // 15-minute & 5-minute on-screen countdown alerts
  useEffect(() => {
    if (!inProgress || secondsLeft == null || secondsLeft <= 0) return
    if (secondsLeft <= 300 && !warnedMilestonesRef.current.has(300)) {
      warnedMilestonesRef.current.add(300)
      warnedMilestonesRef.current.add(900)
      setTimeAlert({ title: 'Final 5 Minutes Warning', body: 'Only 5 minutes or less remain. Your responses will auto-submit when the timer reaches 00:00.' })
    } else if (secondsLeft <= 900 && !warnedMilestonesRef.current.has(900)) {
      warnedMilestonesRef.current.add(900)
      setTimeAlert({ title: '15 Minutes Remaining Alert', body: 'Less than 15 minutes are left in this examination. Please review your marked and unanswered questions.' })
    }
  }, [inProgress, secondsLeft])

  // Proctoring & Integrity Guard: 2 warnings (30s return countdown each), auto-submit on 3rd exit or 30s expiry
  const registerViolation = useCallback(
    (eventType, message) => {
      if (!inProgress || submittingRef.current) return
      const now = Date.now()
      // Cooldown merges simultaneous signals from one action (e.g. Esc + fullscreenchange + blur)
      if (now - lastViolationAtRef.current < 1400) return
      lastViolationAtRef.current = now

      const strike = violationCountRef.current + 1
      violationCountRef.current = strike
      setProctorStrikes(strike)

      if (strike >= 3) {
        writeProctorState(attemptId, { strike, activeWarning: false })
        setProctorWarning(null)
        proctorWarningRef.current = null
        cbtApi.logIntegrity(attemptId, eventType, { strike })
        submitFinalRef.current?.(true)
        return
      }

      const deadlineAt = now + 30_000
      const nextWarning = { strike, eventType, message, deadlineAt }
      writeProctorState(attemptId, { ...nextWarning, activeWarning: true })
      proctorWarningRef.current = nextWarning
      setProctorSeconds(30)
      setProctorWarning(nextWarning)

      cbtApi.logIntegrity(attemptId, eventType, { strike }).then((res) => {
        if (res?.violationCount && res.violationCount > violationCountRef.current) {
          violationCountRef.current = res.violationCount
          setProctorStrikes(res.violationCount)
        }
        if (res?.autoSubmitted || (res?.violationCount ?? 0) >= 3) {
          writeProctorState(attemptId, null)
          setProctorWarning(null)
          proctorWarningRef.current = null
          submitFinalRef.current?.(true)
        }
      })
    },
    [attemptId, inProgress],
  )

  useEffect(() => {
    if (!inProgress) return
    wasFullscreenRef.current = Boolean(document.fullscreenElement)
    let blurTimer = null

    const onVis = () => {
      if (document.hidden) {
        registerViolation('TAB_SWITCH', 'You switched tabs or minimized the exam browser window.')
      }
    }
    const onBlur = () => {
      clearTimeout(blurTimer)
      blurTimer = setTimeout(() => {
        if (!document.hasFocus() && !submittingRef.current) {
          registerViolation('WINDOW_BLUR', 'Focus left the exam window (Alt+Tab / another window detected).')
        }
      }, 150)
    }
    const onFocus = () => clearTimeout(blurTimer)
    const onFs = () => {
      const isFs = Boolean(document.fullscreenElement)
      const wasFs = wasFullscreenRef.current
      wasFullscreenRef.current = isFs
      setFullscreen(isFs)
      if (wasFs && !isFs && !submittingRef.current) {
        registerViolation('FULLSCREEN_EXIT', 'You exited Fullscreen mode (Esc or window exit detected).')
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submittingRef.current) {
        e.preventDefault()
        registerViolation('FULLSCREEN_EXIT', 'Escape (Esc) key press is restricted during the examination.')
      }
    }
    const onBeforeUnload = (e) => {
      if (!submittingRef.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }

    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    document.addEventListener('fullscreenchange', onFs)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      clearTimeout(blurTimer)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('fullscreenchange', onFs)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [inProgress, registerViolation])

  // 30-second countdown to return to fullscreen / exam window before automatic submit
  useEffect(() => {
    if (!proctorWarning || !inProgress) return
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((proctorWarning.deadlineAt - Date.now()) / 1000))
      setProctorSeconds(remaining)
      if (remaining <= 0) {
        writeProctorState(attemptId, null)
        setProctorWarning(null)
        proctorWarningRef.current = null
        submitFinalRef.current?.(true)
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [proctorWarning, inProgress, attemptId])

  const questions = data?.questions ?? []
  const sections = data?.sections ?? []
  const activeIdx = Math.max(0, questions.findIndex((q) => q.questionId === activeQId))
  const currentQ = questions[activeIdx] ?? null
  const currentAns = currentQ ? (answersMap[currentQ.questionId] ?? { selected: null, markedReview: false, visitState: 'NOT_VISITED' }) : null

  const activeSection = useMemo(
    () => sections.find((s) => s.sectionKey === currentQ?.sectionKey) ?? sections[0] ?? null,
    [sections, currentQ],
  )

  useEffect(() => {
    const key = activeSection?.sectionKey
    if (!key) return
    sectionTabRefs.current[key]?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
  }, [activeSection?.sectionKey])

  // Stage input strictly locally (zero API/DB traffic per keystroke while typing essays/inputs)
  const stageAnswerDraft = useCallback(
    (qId, nextSelected, nextMarked) => {
      const visitState = deriveVisit(nextSelected, nextMarked)
      dirtyQuestionsRef.current.add(qId)
      setAnswersMap((prev) => ({
        ...prev,
        [qId]: { ...prev[qId], questionId: qId, selected: nextSelected, markedReview: nextMarked, visitState },
      }))
      stageLocal({
        questionId: qId,
        selected: nextSelected,
        visitState,
        markedReview: nextMarked,
        timeSpentDeltaSec: 0,
        language: lang === 'bilingual' ? undefined : lang,
      })
    },
    [lang, stageLocal],
  )

  const commitQuestion = useCallback(
    (qId, nextSelected, nextMarked, moveDelta = 0) => {
      const nowMs = Date.now()
      const deltaSec = Math.min(3600, Math.max(0, Math.round((nowMs - qStartTimeRef.current) / 1000)))
      qStartTimeRef.current = nowMs
      const visitState = deriveVisit(nextSelected, nextMarked)
      dirtyQuestionsRef.current.delete(qId)

      setAnswersMap((prev) => ({
        ...prev,
        [qId]: { ...prev[qId], questionId: qId, selected: nextSelected, markedReview: nextMarked, visitState },
      }))

      enqueueSave({
        questionId: qId,
        selected: nextSelected,
        visitState,
        markedReview: nextMarked,
        timeSpentDeltaSec: deltaSec,
        language: lang === 'bilingual' ? undefined : lang,
      })

      if (moveDelta !== 0) {
        const nextIdx = activeIdx + moveDelta
        if (nextIdx >= 0 && nextIdx < questions.length) {
          setActiveQId(questions[nextIdx].questionId)
        }
      }
    },
    [activeIdx, enqueueSave, lang, questions],
  )

  const jumpToQuestion = (qId) => {
    if (!currentQ) return
    const q = questions.find((x) => x.questionId === qId)
    const targetSec = sections.find((s) => s.sectionKey === q?.sectionKey)
    if (targetSec?.isLocked || (data?.test?.sectionLocking && activeSection && q?.sectionKey !== activeSection.sectionKey)) return

    if (dirtyQuestionsRef.current.has(currentQ.questionId) || currentAns?.visitState === 'NOT_VISITED') {
      commitQuestion(currentQ.questionId, currentAns?.selected ?? null, Boolean(currentAns?.markedReview), 0)
    } else {
      qStartTimeRef.current = Date.now()
    }
    setActiveQId(qId)
  }

  const openSummary = async () => {
    setActionError(null)
    try {
      await flushAll()
      const summary = await cbtApi.getSummary(attemptId)
      setSummaryModal(summary)
    } catch (err) {
      setActionError(err?.message || 'Unable to load exam summary. Please retry.')
    }
  }

  const handleSubmitSection = async () => {
    if (!activeSection) return
    setActionError(null)
    try {
      await flushAll()
      const res = await cbtApi.submitSection(attemptId, activeSection.sectionKey)
      await query.refetch()
      if (res.nextSectionKey) {
        const nextQ = questions.find((q) => q.sectionKey === res.nextSectionKey)
        if (nextQ) setActiveQId(nextQ.questionId)
      }
    } catch (err) {
      setActionError(err?.message || 'Unable to submit section. Please retry.')
    }
  }

  const returnToFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
    } catch {
      // ignored if fullscreen unsupported
    }
    writeProctorState(attemptId, { strike: violationCountRef.current, activeWarning: false })
    setProctorWarning(null)
    proctorWarningRef.current = null
  }

  if (query.isPending) return <PageLoader label="Preparing your examination paper…" />
  if (query.isError) return <LoadError error={query.error} onRetry={() => query.refetch()} className="my-16" />
  if (!currentQ) return <div className="p-8 text-center">No questions found in this test.</div>

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 select-none">
      {/* Official CBT Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 bg-[#1e40af] px-4 text-white shadow-xs">
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-extrabold tracking-wide text-white">ExamCampus CBT</span>
          <p className="truncate text-sm font-bold sm:text-base">{data.test.title}</p>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <span className="hidden items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-xs text-blue-100 sm:inline-flex">
            {syncState === 'saved' ? <Cloud className="size-3.5 text-emerald-300" /> : <CloudOff className="size-3.5 text-amber-300" />}
            {syncState === 'saving' ? 'Saving…' : syncState === 'pending' ? `${pendingCount} Draft` : 'Synced'}
          </span>

          {data.test.calculatorAllowed && (
            <button type="button" onClick={() => setShowCalc((s) => !s)} className="rounded bg-white/10 p-1.5 hover:bg-white/20" title="Calculator">
              <Calculator className="size-4" />
            </button>
          )}
          {data.test.roughWorkAllowed && (
            <button type="button" onClick={() => setShowRough((s) => !s)} className="rounded bg-white/10 p-1.5 hover:bg-white/20" title="Rough Pad">
              <NotebookPen className="size-4" />
            </button>
          )}
          <button type="button" onClick={() => setShowMobilePalette((s) => !s)} className="rounded bg-white/10 p-1.5 hover:bg-white/20 lg:hidden" title="Question Palette">
            <Grid className="size-4" />
          </button>
          {fullscreen ? (
            <span className="hidden items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-xs font-semibold text-emerald-100 sm:inline-flex" title="Proctored Fullscreen Active">
              <Lock className="size-3.5" /> Fullscreen Active
            </span>
          ) : (
            <button
              type="button"
              onClick={returnToFullscreen}
              className="cbt-classic-btn cbt-classic-white inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-bold"
              title="Re-enter Fullscreen"
            >
              <Maximize2 className="size-3.5 text-[#1e40af]" />
              <span className="hidden sm:inline">View Full Screen</span>
            </button>
          )}
          <button hidden type="button" onClick={openSummary} className="cbt-classic-btn cbt-classic-green inline-flex items-center gap-1.5 rounded border px-3.5 py-1.5 text-xs font-bold">
            <Send className="size-3.5" /> Submit Test
          </button>
        </div>
      </header>

      {secondsLeft != null && secondsLeft <= 900 && secondsLeft > 0 && (
        <div role="alert" className={`flex shrink-0 items-center justify-center gap-2 px-4 py-1.5 text-xs font-bold ${secondsLeft <= 300 ? 'bg-red-600 text-white' : 'bg-amber-100 text-amber-950 border-b border-amber-300'}`}>
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            {secondsLeft <= 300
              ? `Final Warning: Less than 5 minutes left (${formatCountdown(secondsLeft)} remaining)!`
              : `15-Minute Alert: ${formatCountdown(secondsLeft)} remaining. Review your marked & unanswered questions.`}
          </span>
        </div>
      )}

      {actionError && (
        <div role="alert" className="flex shrink-0 items-center justify-between gap-3 border-b border-red-300 bg-red-50 px-4 py-1.5 text-xs font-bold text-red-800">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="rounded px-2 py-0.5 text-red-700 hover:bg-red-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Question Area */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white">
          {/* Sub-header: Q.N badge + Scrollable Section Tabs + Marks Box */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-slate-100 px-3 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="hidden text-[11px] font-bold uppercase tracking-wide text-slate-500 sm:inline">Sections:</span>
              <span className="shrink-0 rounded bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">Q.{activeIdx + 1}</span>
              {sections.length > 2 && (
                <button
                  type="button"
                  aria-label="Scroll sections left"
                  onClick={() => sectionStripRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
                  className="cbt-classic-btn cbt-classic-white grid size-7 shrink-0 place-items-center rounded border"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
              )}
              <div ref={sectionStripRef} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
                {sections.map((sec) => {
                  const isCurrent = activeSection?.sectionKey === sec.sectionKey
                  const firstInSec = questions.find((q) => q.sectionKey === sec.sectionKey)
                  return (
                    <button
                      key={sec.sectionKey}
                      ref={(el) => {
                        sectionTabRefs.current[sec.sectionKey] = el
                      }}
                      type="button"
                      disabled={sec.isLocked || (!isCurrent && !data.test.allowSectionSwitch)}
                      onClick={() => firstInSec && jumpToQuestion(firstInSec.questionId)}
                      className={`cbt-classic-btn whitespace-nowrap rounded border px-3 py-1 text-xs font-bold ${
                        isCurrent
                          ? 'cbt-classic-blue'
                          : sec.isLocked
                            ? 'border-slate-200 bg-slate-200 text-slate-400'
                            : 'cbt-classic-white'
                      }`}
                    >
                      {sec.title}
                      {sec.isLocked && ' (Locked)'}
                    </button>
                  )
                })}
              </div>
              {sections.length > 2 && (
                <button
                  type="button"
                  aria-label="Scroll sections right"
                  onClick={() => sectionStripRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
                  className="cbt-classic-btn cbt-classic-white grid size-7 shrink-0 place-items-center rounded border"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold sm:flex">
                <span className="text-emerald-700">Max Mark: +{currentQ.marks}</span>
                <span className="text-slate-300">|</span>
                <span className="text-rose-600">Negative: -{currentQ.negativeMarks}</span>
              </div>
              {data.test.allowLanguageSwitch && (
                <div className="flex items-center gap-0.5 rounded border border-slate-300 bg-white p-0.5 text-xs font-bold">
                  {[...data.test.languages, ...(data.test.languages.length > 1 ? ['bilingual'] : [])].map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLang(l)}
                      className={`cbt-classic-btn rounded border px-2 py-0.5 uppercase ${lang === l ? 'cbt-classic-blue' : 'cbt-classic-white'}`}
                    >
                      {l === 'bilingual' ? 'Both' : l}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Govt CBT Question Header Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-[#eff6ff] px-5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-[#1e3a8a]">Question No. {activeIdx + 1}</span>
              {currentQ.subjectName && <span className="rounded bg-white px-2 py-0.5 font-semibold text-slate-600 border border-slate-200">{currentQ.subjectName}</span>}
              {currentAns?.visitState === 'ANSWERED_MARKED' && (
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold text-white" style={{ backgroundColor: '#0284c7' }}>
                  <BookmarkCheck className="size-3.5" /> Answered &amp; Marked
                </span>
              )}
              {currentAns?.visitState === 'MARKED_REVIEW' && (
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold text-white" style={{ backgroundColor: '#9333ea' }}>
                  <BookmarkCheck className="size-3.5" /> Marked for Review
                </span>
              )}
              {currentAns?.visitState === 'ANSWERED' && (
                <span className="rounded-full px-2.5 py-0.5 font-bold text-white" style={{ backgroundColor: '#16a34a' }}>
                  Answered
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 font-mono font-bold text-slate-700 lg:hidden">
              Time Left: <span className={secondsLeft != null && secondsLeft <= 300 ? 'text-red-600' : 'text-sky-700'}>{formatCountdown(secondsLeft)}</span>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 select-text [scrollbar-width:thin]">
            {currentQ.passage?.content && (
              <div className="rounded-lg border border-primary-200 bg-primary-50/40 p-4">
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary-800">{currentQ.passage.title || 'Passage'}</p>
                <ContentBlockRenderer content={currentQ.passage.content} language={lang} />
              </div>
            )}

            <ContentBlockRenderer content={currentQ.body} language={lang} />

            <AnswerRenderer
              question={currentQ}
              language={lang}
              value={currentAns?.selected ?? null}
              onChange={(nextSelected) => stageAnswerDraft(currentQ.questionId, nextSelected, Boolean(currentAns?.markedReview))}
            />
          </div>

          {/* Bottom Controls */}
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-300 bg-[#f8fafc] px-4 py-2.5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => commitQuestion(currentQ.questionId, null, false, 0)}
                className="cbt-classic-btn cbt-classic-white rounded border px-3.5 py-2 text-xs font-bold"
              >
                Clear Response
              </button>
              <button
                type="button"
                onClick={() =>
                  commitQuestion(
                    currentQ.questionId,
                    currentAns?.selected ?? null,
                    !currentAns?.markedReview,
                    activeIdx < questions.length - 1 && !currentAns?.markedReview ? 1 : 0,
                  )
                }
                className="cbt-classic-btn cbt-classic-purple rounded border px-3.5 py-2 text-xs font-bold"
              >
                {currentAns?.markedReview
                  ? 'Unmark Review'
                  : activeIdx === questions.length - 1
                    ? 'Mark for Review'
                    : 'Mark for Review & Next'}
              </button>
              {data.test.sectionLocking && activeSection && !activeSection.isLocked && (
                <button
                  type="button"
                  onClick={handleSubmitSection}
                  className="cbt-classic-btn cbt-classic-navy inline-flex items-center gap-1 rounded border px-3 py-2 text-xs font-bold"
                >
                  <Lock className="size-3.5" /> Submit Section
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeIdx === 0}
                onClick={() => jumpToQuestion(questions[activeIdx - 1].questionId)}
                className="cbt-classic-btn cbt-classic-white inline-flex items-center gap-1 rounded border px-3 py-2 text-xs font-bold disabled:opacity-40"
              >
                <ChevronLeft className="size-4" /> Previous
              </button>
              <button
                type="button"
                onClick={() => commitQuestion(currentQ.questionId, currentAns?.selected ?? null, Boolean(currentAns?.markedReview), 1)}
                className="cbt-classic-btn cbt-classic-blue inline-flex items-center gap-1 rounded border px-4 py-2 text-xs font-bold"
              >
                {activeIdx === questions.length - 1 ? 'Save' : 'Save & Next'} <ChevronRight className="size-4" />
              </button>
            </div>
          </footer>
        </main>

        {/* Right Sidebar: Candidate Info + Timer + Scrollable Govt-Exam Section-Wise Palette + Submit */}
        <aside className="hidden h-full min-h-0 w-72 xl:w-[310px] shrink-0 flex-col overflow-hidden border-l border-slate-300 bg-[#e6f0fa] lg:flex">
          <div className="flex shrink-0 items-center gap-3 border-b border-slate-300 bg-white px-3.5 py-2.5">
            <div className="grid size-12 shrink-0 place-items-center rounded border-2 border-slate-300 bg-[#1e40af] text-sm font-extrabold text-white shadow-xs">
              {(user?.name ?? 'ST')
                .split(/\s+/)
                .map((s) => s[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-extrabold uppercase tracking-wide text-slate-800">{user?.name}</p>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700">
                <span>Time Left:</span>
                <span className={`font-mono text-sm font-extrabold ${secondsLeft != null && secondsLeft <= 300 ? 'text-red-600' : 'text-[#1e3a8a]'}`}>
                  {formatCountdown(secondsLeft)}
                </span>
              </div>
            </div>
          </div>
          <QuestionPalette
            questions={questions}
            sections={sections}
            answersMap={answersMap}
            activeQuestionId={currentQ.questionId}
            activeSectionKey={activeSection?.sectionKey}
            onSelect={jumpToQuestion}
          />
          <div className="shrink-0 border-t border-slate-300 bg-white p-2.5">
            <button
              type="button"
              onClick={openSummary}
              className="cbt-classic-btn cbt-classic-green w-full rounded border py-2 text-xs font-bold tracking-wide"
            >
              Submit Examination
            </button>
          </div>
        </aside>
      </div>

      {showMobilePalette && (
        <div className="fixed inset-0 z-[95] flex justify-end bg-slate-950/50 lg:hidden" onClick={() => setShowMobilePalette(false)}>
          <aside className="flex h-full min-h-0 w-80 flex-col overflow-hidden bg-[#e8f0fb] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <QuestionPalette
              questions={questions}
              sections={sections}
              answersMap={answersMap}
              activeQuestionId={currentQ.questionId}
              activeSectionKey={activeSection?.sectionKey}
              onSelect={(qId) => {
                jumpToQuestion(qId)
                setShowMobilePalette(false)
              }}
            />
          </aside>
        </div>
      )}

      {showCalc && <CalculatorModal onClose={() => setShowCalc(false)} />}
      {showRough && <RoughPadModal onClose={() => setShowRough(false)} />}

      {proctorWarning && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/95 p-4 backdrop-blur-md" role="alertdialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border-2 border-red-500 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-full bg-red-100 text-red-600">
                <ShieldAlert className="size-6" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex rounded bg-red-600 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white">
                  {proctorWarning.strike === 1 ? 'Warning 1 of 2' : 'Final Warning (2 of 2)'}
                </span>
                <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                  Fullscreen / Exam Window Violation Detected
                </h2>
              </div>
            </div>

            <p className="text-sm font-medium text-slate-700">{proctorWarning.message}</p>

            <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-bold text-red-800">
                <Clock className="size-4 text-red-600" />
                <span>Return to fullscreen within:</span>
              </div>
              <span className="font-mono text-xl font-extrabold text-red-700">{proctorSeconds}s</span>
            </div>

            <p className="rounded bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 border border-amber-200">
              {proctorWarning.strike === 1
                ? 'If you do not return within 30 seconds, your test will be submitted automatically. Only 1 warning remains before auto-submission.'
                : 'Last chance! Return within 30 seconds or the test auto-submits. A 3rd Esc / Fullscreen exit / window switch will submit your exam immediately.'}
            </p>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={returnToFullscreen}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1e40af] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800"
              >
                <Maximize2 className="size-4" />
                Return to Fullscreen &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {!fullscreen && !proctorWarning && inProgress && !submitting && (
        <div className="fixed inset-0 z-[115] grid place-items-center bg-slate-950/95 p-4 backdrop-blur-md" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-blue-50 text-[#1e40af]">
              <Lock className="size-6" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">Fullscreen Mode Required</h2>
            <p className="text-sm text-slate-600">
              Questions are hidden outside fullscreen mode. Please enter fullscreen to resume your examination.
            </p>
            {proctorStrikes > 0 && (
              <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                Warnings recorded: {proctorStrikes} of 2 (auto-submits on 3rd violation).
              </p>
            )}
            <button
              type="button"
              onClick={returnToFullscreen}
              className="cbt-classic-btn cbt-classic-navy inline-flex w-full items-center justify-center gap-2 rounded border px-5 py-2.5 text-sm font-bold"
            >
              <Maximize2 className="size-4" />
              Enter Fullscreen &amp; Resume Exam
            </button>
          </div>
        </div>
      )}

      {timeAlert && (
        <div className="fixed inset-0 z-[105] grid place-items-center bg-slate-950/60 p-4" role="alertdialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-amber-300 bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="size-6 shrink-0" />
              <h2 className="text-lg font-bold text-ink">{timeAlert.title}</h2>
            </div>
            <p className="text-sm text-slate-600">{timeAlert.body}</p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setTimeAlert(null)}
                className="rounded-lg bg-primary-600 px-5 py-2 text-sm font-bold text-white hover:bg-primary-700"
              >
                OK, Continue Test
              </button>
            </div>
          </div>
        </div>
      )}

      {summaryModal && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl space-y-4">
            <h2 className="text-xl font-bold text-primary-900">Examination Summary</h2>
            <p className="text-sm text-slate-600">Review your attempt status before final submission:</p>
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-4 text-sm">
              <div>Total Questions: <strong>{summaryModal.totalQuestions}</strong></div>
              <div>Answered: <strong className="text-emerald-700">{summaryModal.counts.ANSWERED}</strong></div>
              <div>Not Answered: <strong className="text-red-700">{summaryModal.counts.NOT_ANSWERED}</strong></div>
              <div>Not Visited: <strong>{summaryModal.counts.NOT_VISITED}</strong></div>
              <div>Marked for Review: <strong className="text-purple-700">{summaryModal.counts.MARKED_REVIEW}</strong></div>
              <div>Answered & Marked: <strong className="text-purple-700">{summaryModal.counts.ANSWERED_MARKED}</strong></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSummaryModal(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">
                Back to Test
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitFinal(false)}
                className="rounded-lg bg-primary-600 px-5 py-2 text-sm font-bold text-white hover:bg-primary-700"
              >
                {submitting ? 'Submitting…' : 'Confirm Final Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
