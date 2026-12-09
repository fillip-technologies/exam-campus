import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/auth/useAuth'
import { ArrowRight, Bell, Menu, Search, X } from 'lucide-react'
import { useMarkAllNotificationsRead, useMarkNotificationRead, useStudentNotifications } from '@/api/student'
import AnnouncementBar from './AnnouncementBar'
import Logo from '@/components/common/Logo'
import NavItem from './NavItem'
import DropdownPanel from './DropdownPanel'
import { ColumnsMega } from './MegaPanels'
import CategoryMega from './CategoryMega'
import SmartLink from '@/components/common/SmartLink'
import { iconFor } from '@/lib/icons'
import { cleanNav } from '@/lib/links'
import SearchPanel from './SearchPanel'
import SearchCombobox from '@/components/common/SearchCombobox'
import MobileDrawer from './MobileDrawer'
import { useLayout } from '@/api/public'

export default function Header() {
  const [openId, setOpenId] = useState(null)
  // The active nav item follows the current page: Academic hubs vs Exam hubs.
  const { pathname } = useLocation()
  const { isLoggedIn, logout, openLogin } = useAuth()
  const { data: layout } = useLayout()
  // cleanNav: dropdown items without a page are left out (see src/lib/links.js)
  const navItems = cleanNav(layout?.nav).map((n) => ({ ...n, icon: iconFor(n.icon) }))
  const header = layout?.site.header
  const activeId = navItems.find((n) => n.activePathPrefix && pathname.startsWith(n.activePathPrefix))?.id ?? null
  const [searchOpen, setSearchOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const notificationsQuery = useStudentNotifications(isLoggedIn)
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0
  const [scrolled, setScrolled] = useState(false)
  const headerRef = useRef(null)
  const closeTimer = useRef()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpenId(null)
      setSearchOpen(false)
      setDrawerOpen(false)
    }
    const onPointer = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenId(null)
        setSearchOpen(false)
        setNotifOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
    }
  }, [])

  const cancelClose = () => clearTimeout(closeTimer.current)
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = setTimeout(() => setOpenId(null), 140)
  }
  const onEnter = (id) => {
    cancelClose()
    setOpenId(id)
    setSearchOpen(false)
  }
  const onToggle = (id) => {
    setOpenId((c) => (c === id ? null : id))
    setSearchOpen(false)
  }
  // Clicking any link inside a panel marks that section as the active one
  const navigateFrom = () => () => {
    setOpenId(null)
  }

  const current = navItems.find((n) => n.id === openId)

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50"
      onMouseEnter={cancelClose}
      onMouseLeave={scheduleClose}
    >
      <AnnouncementBar announcements={layout?.announcements} />

      <div
        className={`border-b bg-white/95 backdrop-blur transition-shadow duration-200 ${
          scrolled || openId || searchOpen
            ? 'border-slate-200 shadow-md shadow-primary-900/5'
            : 'border-slate-200'
        }`}
      >
        <div className="mx-auto flex h-16 items-center justify-between gap-4 md:h-[4.5rem] px-4 sm:px-6 lg:px-12">
          <Logo site={layout?.site} />

          <nav aria-label="Primary" className="hidden xl:block">
            <ul className="flex items-center gap-0.5 2xl:gap-1">
              {navItems.map((item) =>
                item.type === 'link' ? (
                  <li key={item.id}>
                    <SmartLink
                      href={item.href}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-sm font-semibold 2xl:px-3 focus-visible:outline-2 focus-visible:outline-accent-600 ${
                        activeId === item.id ? 'text-primary-800' : 'text-slate-600 hover:text-primary-800'
                      }`}
                    >
                      {item.icon && <item.icon className="size-4 text-accent-700" aria-hidden="true" />}
                      {item.label}
                    </SmartLink>
                  </li>
                ) : (
                <NavItem
                  key={item.id}
                  item={item}
                  open={openId === item.id}
                  active={activeId === item.id}
                  onToggle={onToggle}
                  onEnter={onEnter}
                >
                  {openId === item.id && item.type === 'dropdown' && (
                    <DropdownPanel item={item} onNavigate={navigateFrom(item.id)} />
                  )}
                </NavItem>
                ),
              )}
            </ul>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              aria-label={searchOpen ? 'Close search' : 'Open search'}
              aria-expanded={searchOpen}
              aria-controls="header-search"
              onClick={() => {
                setSearchOpen((o) => !o)
                setOpenId(null)
              }}
              className={`hidden size-10 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent-600 md:grid ${
                searchOpen ? 'bg-primary-800 text-white' : 'text-slate-600 hover:bg-primary-50 hover:text-primary-800'
              }`}
            >
              {searchOpen ? <X className="size-5" aria-hidden="true" /> : <Search className="size-5" aria-hidden="true" />}
            </button>
            {isLoggedIn ? (
              <div className="hidden items-center gap-2 sm:flex">
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Notifications"
                    onClick={() => setNotifOpen((o) => !o)}
                    className="relative grid size-9 place-items-center rounded-full text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-primary-50 hover:text-primary-800"
                  >
                    <Bell className="size-4" aria-hidden="true" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[0.625rem] font-bold text-white">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                        <span className="text-xs font-bold uppercase tracking-wide text-ink">Notifications</span>
                        {unreadCount > 0 && (
                          <button type="button" onClick={() => markAllRead.mutate()} className="text-xs font-semibold text-primary-700 hover:underline">
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                        {(notificationsQuery.data?.items ?? []).slice(0, 10).map((n) => (
                          <Link
                            key={n.id}
                            to={n.linkUrl || '/student'}
                            onClick={() => {
                              if (!n.readAt) markRead.mutate(n.id)
                              setNotifOpen(false)
                            }}
                            className={`block px-4 py-3 text-xs hover:bg-slate-50 ${!n.readAt ? 'bg-primary-50/40' : ''}`}
                          >
                            <div className="font-semibold text-ink">{n.title}</div>
                            <div className="mt-0.5 line-clamp-2 text-slate-500">{n.body}</div>
                          </Link>
                        ))}
                        {!(notificationsQuery.data?.items?.length > 0) && (
                          <p className="px-4 py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <Link
                  to="/student"
                  className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold ring-1 ring-inset transition-colors focus-visible:outline-2 focus-visible:outline-accent-600 ${
                    pathname.startsWith('/student')
                      ? 'bg-primary-50 text-primary-800 ring-primary-200'
                      : 'text-primary-800 ring-slate-300 hover:bg-primary-50'
                  }`}
                >
                  My Dashboard
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold text-slate-600 ring-1 ring-inset ring-slate-300 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-accent-600"
                >
                  Logout
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => openLogin()} className="hidden whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold text-primary-800 ring-1 ring-inset ring-slate-300 transition-colors hover:bg-primary-50 hover:ring-primary-200 focus-visible:outline-2 focus-visible:outline-accent-600 sm:inline-block">
                {header?.loginLabel ?? 'Login'}
              </button>
            )}
            <SmartLink
              href={header?.cta?.href ?? '#start'}
              className="group hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-accent-500 px-4 py-2 text-sm font-bold text-primary-900 shadow-sm transition-all hover:-translate-y-px hover:bg-accent-400 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-600 sm:inline-flex"
            >
              {header?.cta?.label ?? 'Start Learning'}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 xl:hidden 2xl:block" aria-hidden="true" />
            </SmartLink>
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-drawer"
              onClick={() => setDrawerOpen(true)}
              className="grid size-10 place-items-center rounded-md text-ink transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-accent-600 xl:hidden"
            >
              <Menu className="size-6" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Phones: the search bar is always visible under the logo row (no search icon). */}
        <div className="px-4 pb-3 pt-1 md:hidden">
          <SearchCombobox size="sm" placeholder={layout?.site.searchPlaceholder} />
        </div>

        {current?.type === 'mega' && (
          <div className="hidden xl:block">
            {current.columns && <ColumnsMega id={`panel-${current.id}`} item={current} onNavigate={navigateFrom(current.id)} />}
            {current.categories?.length > 0 && <CategoryMega id={`panel-${current.id}`} item={current} onNavigate={navigateFrom(current.id)} />}
          </div>
        )}

        {searchOpen && <SearchPanel id="header-search" suggestions={layout?.search.suggestions ?? []} onClose={() => setSearchOpen(false)} />}
      </div>

      {drawerOpen && <MobileDrawer layout={layout} navItems={navItems} onClose={() => setDrawerOpen(false)} />}
    </header>
  )
}
