import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, qs } from './client'

export const studentApi = {
  getOverview: () => api('/student/overview'),
  getEnrollments: () => api('/student/enrollments'),
  getTestSeries: () => api('/student/test-series'),
  getTests: (filters) => api(`/student/tests${qs(filters)}`),
  getHistory: (params) => api(`/student/test-history${qs(params)}`),
  getAnalytics: () => api('/student/analytics'),
  getBookmarks: () => api('/student/bookmarks'),
  removeBookmark: (bookmarkId) => api(`/student/bookmarks/${encodeURIComponent(bookmarkId)}`, { method: 'DELETE' }),
  getInvoices: () => api('/student/invoices'),
  getNotifications: () => api('/student/notifications'),
  markNotificationRead: (id) => api(`/student/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', body: {} }),
  markAllNotificationsRead: () => api('/student/notifications/read-all', { method: 'POST', body: {} }),
}

export const useStudentOverview = () =>
  useQuery({ queryKey: ['student', 'overview'], queryFn: studentApi.getOverview })

export const useStudentEnrollments = () =>
  useQuery({ queryKey: ['student', 'enrollments'], queryFn: studentApi.getEnrollments })

export const useStudentTestSeries = () =>
  useQuery({ queryKey: ['student', 'test-series'], queryFn: studentApi.getTestSeries })

export const useStudentTests = (filters) =>
  useQuery({
    queryKey: ['student', 'tests', filters],
    queryFn: () => studentApi.getTests(filters),
    placeholderData: keepPreviousData,
  })

export const useStudentHistory = (params) =>
  useQuery({
    queryKey: ['student', 'history', params],
    queryFn: () => studentApi.getHistory(params),
    placeholderData: keepPreviousData,
  })

export const useStudentAnalytics = () =>
  useQuery({ queryKey: ['student', 'analytics'], queryFn: studentApi.getAnalytics })

export const useStudentBookmarks = () =>
  useQuery({ queryKey: ['student', 'bookmarks'], queryFn: studentApi.getBookmarks })

export function useRemoveBookmark() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (bookmarkId) => studentApi.removeBookmark(bookmarkId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['student', 'bookmarks'] })
      qc.invalidateQueries({ queryKey: ['student', 'overview'] })
    },
  })
}

export const useStudentInvoices = () =>
  useQuery({ queryKey: ['student', 'invoices'], queryFn: studentApi.getInvoices })

export const useStudentNotifications = (enabled = true) =>
  useQuery({ queryKey: ['student', 'notifications'], queryFn: studentApi.getNotifications, enabled, refetchInterval: 60_000 })

export function useMarkNotificationRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => studentApi.markNotificationRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'notifications'] }),
  })
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => studentApi.markAllNotificationsRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'notifications'] }),
  })
}
