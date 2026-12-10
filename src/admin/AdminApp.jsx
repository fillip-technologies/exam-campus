import { Route, Routes } from 'react-router-dom'
import { useAuth } from '@/context/auth/useAuth'
import { isStaff } from '@/services/authService'
import { PageLoader } from '@/components/common/LoadState'
import AdminLayout from './AdminLayout'
import { AdminUiProvider } from './ui'
import Dashboard from './pages/Dashboard'
import LoginPage from './pages/LoginPage'
import ResourceListPage from './pages/ResourceListPage'
import ResourceEditPage from './pages/ResourceEditPage'
import SiteSettingsPage from './pages/SiteSettingsPage'
import PaymentSettingsPage from './pages/PaymentSettingsPage'
import MediaPage from './pages/MediaPage'
import UsersPage from './pages/UsersPage'
import AuditLogPage from './pages/AuditLogPage'
import EnrollmentsPage from './pages/Enrollments/EnrollmentsPage'
import ManualEvalPage from './pages/Evaluations/ManualEvalPage'
import ReportsPage from './pages/Reports/ReportsPage'
import SubjectsPage from './pages/SubjectManagement/SubjectsPage'
import TypingPassagesPage from './pages/TypingTests/TypingPassagesPage'
import QuestionListPage from './pages/QuestionBank/QuestionListPage'
import QuestionEditorPage from './pages/QuestionBank/QuestionEditorPage'
import QuestionBulkImportPage from './pages/QuestionBank/QuestionBulkImportPage'
import TestListPage from './pages/TestBuilder/TestListPage'
import TestBuilderPage from './pages/TestBuilder/TestBuilderPage'
import NotFound from './pages/NotFound'

/**
 * Admin panel (/admin/*), loaded as its own chunk. Staff (SUPPORT and above) only; the API checks every
 * request again, so hiding a screen here is convenience, not security.
 */
export default function AdminApp() {
  const { user, ready } = useAuth()
  if (!ready) return <PageLoader label="Checking your session…" />
  if (!isStaff(user)) return <LoginPage />

  return (
    <AdminUiProvider>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="r/:resource" element={<ResourceListPage />} />
          <Route path="r/:resource/:id" element={<ResourceEditPage />} />
          <Route path="settings" element={<SiteSettingsPage />} />
          <Route path="payment-settings" element={<PaymentSettingsPage />} />
          <Route path="media" element={<MediaPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="enrollments" element={<EnrollmentsPage />} />
          <Route path="audit" element={<AuditLogPage />} />
          <Route path="subjects" element={<SubjectsPage />} />
          <Route path="questions" element={<QuestionListPage />} />
          <Route path="questions/import" element={<QuestionBulkImportPage />} />
          <Route path="questions/:id" element={<QuestionEditorPage />} />
          <Route path="tests" element={<TestListPage />} />
          <Route path="tests/:id" element={<TestBuilderPage />} />
          <Route path="typing-passages" element={<TypingPassagesPage />} />
          <Route path="evaluations" element={<ManualEvalPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AdminUiProvider>
  )
}
