import { useMutation, useQuery } from '@tanstack/react-query'
import { api, qs } from './client'

export const typingApi = {
  listPassages: (language) => api(`/typing/passages${qs(language ? { language } : {})}`),
  getPassage: (passageId) => api(`/typing/passages/${encodeURIComponent(passageId)}`),
  submitAttempt: (passageId, body) =>
    api(`/typing/passages/${encodeURIComponent(passageId)}/submit`, { method: 'POST', body }),
}

export const useTypingPassages = (language) =>
  useQuery({ queryKey: ['typing', 'passages', language ?? 'all'], queryFn: () => typingApi.listPassages(language) })

export const useTypingSession = (passageId) =>
  useQuery({ queryKey: ['typing', 'session', passageId], queryFn: () => typingApi.getPassage(passageId), enabled: Boolean(passageId), refetchOnWindowFocus: false })

export const useSubmitTyping = (passageId) =>
  useMutation({ mutationFn: (body) => typingApi.submitAttempt(passageId, body) })
