import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'

export const cbtApi = {
  getInstructions: (testId) => api(`/cbt/tests/${encodeURIComponent(testId)}/instructions`),
  startTest: (testId, body) => api(`/cbt/tests/${encodeURIComponent(testId)}/start`, { method: 'POST', body }),
  getAttempt: (attemptId) => api(`/cbt/attempts/${encodeURIComponent(attemptId)}`),
  saveAnswer: (attemptId, questionId, body) => api(`/cbt/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(questionId)}`, { method: 'PUT', body }),
  batchSync: (attemptId, items) => api(`/cbt/attempts/${encodeURIComponent(attemptId)}/answers/batch`, { method: 'POST', body: { items } }),
  submitSection: (attemptId, sectionKey) => api(`/cbt/attempts/${encodeURIComponent(attemptId)}/submit-section`, { method: 'POST', body: { sectionKey } }),
  getSummary: (attemptId) => api(`/cbt/attempts/${encodeURIComponent(attemptId)}/summary`),
  submitAttempt: (attemptId, isAuto = false) => api(`/cbt/attempts/${encodeURIComponent(attemptId)}/submit`, { method: 'POST', body: { isAuto } }),
  logIntegrity: (attemptId, eventType, metadata) =>
    api(`/cbt/attempts/${encodeURIComponent(attemptId)}/integrity`, { method: 'POST', body: { eventType, metadata } }).catch(() => null),
}

export const useTestInstructions = (testId) => useQuery({ queryKey: ['cbt', 'instructions', testId], queryFn: () => cbtApi.getInstructions(testId), enabled: Boolean(testId) })
export const useAttemptState = (attemptId) => useQuery({ queryKey: ['cbt', 'attempt', attemptId], queryFn: () => cbtApi.getAttempt(attemptId), enabled: Boolean(attemptId), refetchOnWindowFocus: false })
export const useStartTest = (testId) => useMutation({ mutationFn: (body) => cbtApi.startTest(testId, body) })
