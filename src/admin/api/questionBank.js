import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, download, qs } from '@/api/client'

export const qbApi = {
  taxonomyTree: () => api('/admin/taxonomy/tree'),
  listSubjects: (p) => api(`/admin/subjects${qs(p)}`),
  createSubject: (body) => api('/admin/subjects', { method: 'POST', body }),
  updateSubject: (id, body) => api(`/admin/subjects/${id}`, { method: 'PATCH', body }),
  deleteSubject: (id) => api(`/admin/subjects/${id}`, { method: 'DELETE' }),

  listChapters: (p) => api(`/admin/chapters${qs(p)}`),
  createChapter: (body) => api('/admin/chapters', { method: 'POST', body }),
  updateChapter: (id, body) => api(`/admin/chapters/${id}`, { method: 'PATCH', body }),
  deleteChapter: (id) => api(`/admin/chapters/${id}`, { method: 'DELETE' }),

  listTopics: (p) => api(`/admin/topics${qs(p)}`),
  createTopic: (body) => api('/admin/topics', { method: 'POST', body }),
  updateTopic: (id, body) => api(`/admin/topics/${id}`, { method: 'PATCH', body }),
  deleteTopic: (id) => api(`/admin/topics/${id}`, { method: 'DELETE' }),

  listSubtopics: (p) => api(`/admin/subtopics${qs(p)}`),
  createSubtopic: (body) => api('/admin/subtopics', { method: 'POST', body }),
  updateSubtopic: (id, body) => api(`/admin/subtopics/${id}`, { method: 'PATCH', body }),
  deleteSubtopic: (id) => api(`/admin/subtopics/${id}`, { method: 'DELETE' }),

  listPassages: (p) => api(`/admin/passages${qs(p)}`),
  createPassage: (body) => api('/admin/passages', { method: 'POST', body }),

  listQuestions: (p) => api(`/admin/questions${qs(p)}`),
  getQuestion: (id) => api(`/admin/questions/${id}`),
  createQuestion: (body) => api('/admin/questions', { method: 'POST', body }),
  updateQuestion: (id, body) => api(`/admin/questions/${id}`, { method: 'PATCH', body }),
  duplicateQuestion: (id) => api(`/admin/questions/${id}/duplicate`, { method: 'POST' }),
  setQuestionStatus: (id, status) => api(`/admin/questions/${id}/status`, { method: 'POST', body: { status } }),
  listQuestionRevisions: (id) => api(`/admin/questions/${id}/revisions`),
  restoreQuestionRevision: (id, revId) => api(`/admin/questions/${id}/revisions/${revId}/restore`, { method: 'POST' }),
  deleteQuestion: (id) => api(`/admin/questions/${id}`, { method: 'DELETE' }),

  downloadTemplate: (kind, format = 'xlsx') => download(`/admin/questions/templates/${kind}${qs({ format })}`, `examcampus-${kind}-template.${format}`),
  exportQuestions: (format = 'xlsx') => download(`/admin/questions/export${qs({ format })}`, `examcampus-questions.${format}`),
  listImports: () => api('/admin/questions/imports'),
  previewImport: (file) => {
    const body = new FormData()
    body.append('file', file)
    return api('/admin/questions/import/preview', { method: 'POST', body })
  },
  commitImport: (file, skipDuplicates = true) => {
    const body = new FormData()
    body.append('file', file)
    return api(`/admin/questions/import/commit${qs({ skipDuplicates })}`, { method: 'POST', body })
  },
}

export const useTaxonomyTree = () => useQuery({ queryKey: ['admin', 'taxonomy', 'tree'], queryFn: qbApi.taxonomyTree, staleTime: 60_000 })
export const usePassages = () => useQuery({ queryKey: ['admin', 'passages'], queryFn: () => qbApi.listPassages({ pageSize: 100 }) })
export const useQuestionsList = (params) => useQuery({ queryKey: ['admin', 'questions', 'list', params], queryFn: () => qbApi.listQuestions(params) })
export const useQuestionDetail = (id) => useQuery({ queryKey: ['admin', 'questions', 'row', id], queryFn: () => qbApi.getQuestion(id), enabled: Boolean(id) && id !== 'new' })
export const useImportHistory = () => useQuery({ queryKey: ['admin', 'questions', 'imports'], queryFn: qbApi.listImports })

export function useQbMutation(fn, opts = {}) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    ...opts,
    onSuccess: (data, vars, ctx) => {
      qc.invalidateQueries({ queryKey: ['admin', 'questions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'taxonomy'] })
      qc.invalidateQueries({ queryKey: ['admin', 'passages'] })
      opts.onSuccess?.(data, vars, ctx)
    },
  })
}
