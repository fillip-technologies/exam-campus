import { useCallback, useEffect, useRef, useState } from 'react'
import { cbtApi } from '@/api/cbt'

const queueKey = (attemptId) => `ec_cbt_pending_${attemptId}`

export function readPendingQueue(attemptId) {
  try {
    return JSON.parse(sessionStorage.getItem(queueKey(attemptId)) ?? '{}')
  } catch {
    return {}
  }
}

function writeQueue(attemptId, map) {
  try {
    if (Object.keys(map).length === 0) sessionStorage.removeItem(queueKey(attemptId))
    else sessionStorage.setItem(queueKey(attemptId), JSON.stringify(map))
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Scalable submit-first & action-batched autosave queue.
 * - `stageLocal()`: updates local sessionStorage immediately with ZERO API/DB calls per keystroke (handles 100+ concurrent typists effortlessly).
 * - `commitNow()`: syncs on explicit Save & Next, Mark for Review, Section Submit, Question Jump, or offline recovery.
 * - `flushAll()`: atomically batch-syncs every pending answer to `/answers/batch` on Final Submit.
 */
export function useAutosaveQueue(attemptId, initialAnswers = [], active = true) {
  const revRef = useRef({})
  const [syncState, setSyncState] = useState('saved')
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    const queued = attemptId ? readPendingQueue(attemptId) : {}
    for (const a of initialAnswers) {
      const qRev = queued[a.questionId]?.revision ?? 0
      revRef.current[a.questionId] = Math.max(revRef.current[a.questionId] ?? 0, a.revision ?? 0, qRev)
    }
    for (const [qId, item] of Object.entries(queued)) {
      revRef.current[qId] = Math.max(revRef.current[qId] ?? 0, item?.revision ?? 0)
    }
    setPendingCount(Object.keys(queued).length)
    setSyncState(Object.keys(queued).length > 0 ? 'pending' : 'saved')
  }, [attemptId, initialAnswers])

  const flushAll = useCallback(async () => {
    if (!attemptId) return true
    const pending = readPendingQueue(attemptId)
    const items = Object.values(pending)
    if (items.length === 0) {
      setSyncState('saved')
      setPendingCount(0)
      return true
    }
    setSyncState('saving')
    try {
      await cbtApi.batchSync(attemptId, items)
      const latest = readPendingQueue(attemptId)
      for (const sent of items) {
        if (latest[sent.questionId]?.revision === sent.revision) {
          delete latest[sent.questionId]
        }
      }
      writeQueue(attemptId, latest)
      const rem = Object.keys(latest).length
      setPendingCount(rem)
      setSyncState(rem === 0 ? 'saved' : 'pending')
      return rem === 0
    } catch {
      setSyncState('pending')
      setPendingCount(items.length)
      return false
    }
  }, [attemptId])

  useEffect(() => {
    if (!active) return
    const onOnline = () => flushAll()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [active, flushAll])

  /** Stores response strictly locally (zero network request during typing). */
  const stageLocal = useCallback(
    ({ questionId, selected, visitState, markedReview, timeSpentDeltaSec = 0, language }) => {
      if (!attemptId || !active) return null
      const nextRev = (revRef.current[questionId] ?? 0) + 1
      revRef.current[questionId] = nextRev

      const q = readPendingQueue(attemptId)
      const prevDelta = q[questionId]?.timeSpentDeltaSec ?? 0
      const payload = {
        questionId,
        selected,
        visitState,
        markedReview,
        timeSpentDeltaSec: Math.min(3600, prevDelta + timeSpentDeltaSec),
        revision: nextRev,
        language,
      }
      q[questionId] = payload
      writeQueue(attemptId, q)
      setPendingCount(Object.keys(q).length)
      setSyncState('pending')
      return payload
    },
    [attemptId, active],
  )

  /** Persists a question to the server immediately (triggered on Save & Next / Mark / Previous / Jump). */
  const enqueueSave = useCallback(
    async ({ questionId, selected, visitState, markedReview, timeSpentDeltaSec = 0, language, immediate = true }) => {
      const payload = stageLocal({ questionId, selected, visitState, markedReview, timeSpentDeltaSec, language })
      if (!payload || !immediate) return

      setSyncState('saving')
      try {
        await cbtApi.saveAnswer(attemptId, questionId, payload)
        const latestQ = readPendingQueue(attemptId)
        if (latestQ[questionId]?.revision === payload.revision) {
          delete latestQ[questionId]
          writeQueue(attemptId, latestQ)
        }
        const rem = Object.keys(latestQ).length
        setPendingCount(rem)
        setSyncState(rem === 0 ? 'saved' : 'pending')
      } catch {
        setSyncState('pending')
      }
    },
    [attemptId, stageLocal],
  )

  return { stageLocal, enqueueSave, flushAll, syncState, pendingCount }
}
