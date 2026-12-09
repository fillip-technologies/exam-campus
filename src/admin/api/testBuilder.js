import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, qs } from '@/api/client'

export const tbApi = {
  listTests: (p) => api(`/admin/tests${qs(p)}`),
  getTest: (id) => api(`/admin/tests/${id}`),
  createTest: (body) => api('/admin/tests', { method: 'POST', body }),
  updateTest: (id, body) => api(`/admin/tests/${id}`, { method: 'PATCH', body }),
  deleteTest: (id) => api(`/admin/tests/${id}`, { method: 'DELETE' }),
  reorderTests: (ids) => api('/admin/tests/reorder', { method: 'PATCH', body: { ids } }),
  duplicateTest: (id) => api(`/admin/tests/${id}/duplicate`, { method: 'POST' }),
  clonePattern: (id, stageId) => api(`/admin/tests/${id}/clone-pattern`, { method: 'POST', body: { stageId } }),

  addSection: (testId, body) => api(`/admin/tests/${testId}/sections`, { method: 'POST', body }),
  updateSection: (testId, sectionId, body) => api(`/admin/tests/${testId}/sections/${sectionId}`, { method: 'PATCH', body }),
  deleteSection: (testId, sectionId) => api(`/admin/tests/${testId}/sections/${sectionId}`, { method: 'DELETE' }),
  assignQuestions: (testId, items) => api(`/admin/tests/${testId}/questions`, { method: 'PUT', body: { items } }),

  randomPreview: (testId) => api(`/admin/tests/${testId}/random-preview`, { method: 'POST' }),
  publishTest: (testId) => api(`/admin/tests/${testId}/publish`, { method: 'POST' }),
  unpublishTest: (testId) => api(`/admin/tests/${testId}/unpublish`, { method: 'POST' }),
  archiveTest: (testId) => api(`/admin/tests/${testId}/archive`, { method: 'POST' }),
  getAttempts: (testId) => api(`/admin/tests/${testId}/attempts`),
}

export const useTestsList = (params) => useQuery({ queryKey: ['admin', 'tests', 'list', params], queryFn: () => tbApi.listTests(params) })
export const useTestDetail = (id) => useQuery({ queryKey: ['admin', 'tests', 'row', id], queryFn: () => tbApi.getTest(id), enabled: Boolean(id) && id !== 'new' })
export const useTestAttempts = (id, enabled = true) => useQuery({ queryKey: ['admin', 'tests', 'attempts', id], queryFn: () => tbApi.getAttempts(id), enabled: Boolean(id) && enabled })

export function useTbMutation(fn, opts = {}) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    ...opts,
    onSuccess: (data, vars, ctx) => {
      qc.invalidateQueries({ queryKey: ['admin', 'tests'] })
      qc.invalidateQueries({ queryKey: ['admin', 'series'] })
      qc.invalidateQueries({ queryKey: ['public'] })
      opts.onSuccess?.(data, vars, ctx)
    },
  })
}
