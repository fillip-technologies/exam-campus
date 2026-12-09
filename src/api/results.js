import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'

export const resultsApi = {
  getScorecard: (attemptId) => api(`/results/${encodeURIComponent(attemptId)}`),
  getSolutions: (attemptId) => api(`/results/${encodeURIComponent(attemptId)}/solutions`),
  getAnalytics: (attemptId) => api(`/results/${encodeURIComponent(attemptId)}/analytics`),
  getLeaderboard: (testId) => api(`/results/tests/${encodeURIComponent(testId)}/leaderboard`),
  toggleBookmark: (attemptId, questionId) =>
    api(`/results/${encodeURIComponent(attemptId)}/questions/${encodeURIComponent(questionId)}/bookmark`, { method: 'POST' }),
  reportQuestion: (attemptId, questionId, body) =>
    api(`/results/${encodeURIComponent(attemptId)}/questions/${encodeURIComponent(questionId)}/report`, { method: 'POST', body }),
}

export const useScorecard = (attemptId) =>
  useQuery({ queryKey: ['results', 'scorecard', attemptId], queryFn: () => resultsApi.getScorecard(attemptId), enabled: Boolean(attemptId) })

export const useSolutions = (attemptId) =>
  useQuery({ queryKey: ['results', 'solutions', attemptId], queryFn: () => resultsApi.getSolutions(attemptId), enabled: Boolean(attemptId) })

export const useAttemptAnalytics = (attemptId) =>
  useQuery({ queryKey: ['results', 'analytics', attemptId], queryFn: () => resultsApi.getAnalytics(attemptId), enabled: Boolean(attemptId) })

export const useLeaderboard = (testId) =>
  useQuery({ queryKey: ['results', 'leaderboard', testId], queryFn: () => resultsApi.getLeaderboard(testId), enabled: Boolean(testId) })

export function useToggleBookmark(attemptId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (questionId) => resultsApi.toggleBookmark(attemptId, questionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['results', 'solutions', attemptId] })
    },
  })
}

export const useReportQuestion = (attemptId) =>
  useMutation({ mutationFn: ({ questionId, reason, details }) => resultsApi.reportQuestion(attemptId, questionId, { reason, details }) })
