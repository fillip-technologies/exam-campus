import { NavLink, Outlet } from 'react-router-dom'
import { Award, BarChart3, Bookmark, ClipboardList, CreditCard, History, Keyboard, Layers, LayoutDashboard, Lock } from 'lucide-react'
import { useAuth } from '@/context/auth/useAuth'
import { PageLoader } from '@/components/common/LoadState'
import { usePageMeta } from '@/lib/usePageMeta'

const NAV = [
  { to: '/student', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/student/test-series', label: 'My Test Series', icon: Layers },
  { to: '/student/passes', label: 'My Passes & Enrollments', icon: Award },
  { to: '/student/tests', label: 'Available Tests', icon: ClipboardList },
  { to: '/student/typing', label: 'Typing Tests', icon: Keyboard },
  { to: '/student/history', label: 'History & Results', icon: History },
  { to: '/student/analytics', label: 'Performance Analytics', icon: BarChart3 },
  { to: '/student/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/student/invoices', label: 'Purchases & Invoices', icon: CreditCard },
]

export default function StudentLayout() {
  const { user, ready, isLoggedIn, openLogin } = useAuth()
  usePageMeta({ title: 'Student Dashboard | ExamCampus' })

  if (!ready) return <PageLoader label="Checking your session…" />

  if (!isLoggedIn) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <Lock className="mx-auto size-10 text-primary-600" />
          <h1 className="mt-4 text-2xl font-bold text-ink">Student Dashboard</h1>
          <p className="mt-2 text-sm text-slate-600">
            Log in to view your enrolled test series, active passes, continue tests, review detailed solutions, and track your exam analytics.
          </p>
          <button
            type="button"
            onClick={() => openLogin({ reason: 'Log in to access your Student Dashboard.' })}
            className="mt-6 rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-700"
          >
            Login / Sign Up
          </button>
        </div>
      </section>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary-100 bg-white px-6 py-5 shadow-xs">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-primary-600">Student Workspace</p>
          <h1 className="mt-0.5 text-2xl font-extrabold text-primary-900">Welcome back, {user.name}</h1>
          <p className="text-xs text-slate-500">{user.email ?? user.mobile}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <NavLink
            to="/student/tests"
            className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
          >
            Browse Tests
          </NavLink>
          <NavLink
            to="/test-series"
            className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Explore Series
          </NavLink>
        </div>
      </div>

      {/* Horizontal pills on tablet/mobile */}
      <nav aria-label="Student sections" className="mb-6 flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                isActive ? 'bg-primary-600 text-white shadow-xs' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`
            }
          >
            <item.icon className="size-3.5" aria-hidden="true" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[15.5rem_1fr]">
        <aside className="hidden lg:block">
          <nav aria-label="Student sidebar" className="sticky top-24 space-y-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-primary-50 text-primary-800 ring-1 ring-inset ring-primary-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
                  }`
                }
              >
                <item.icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
