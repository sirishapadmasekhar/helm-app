
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  MoreHorizontal,
  LogOut,
  X,
  ChevronRight,
  Menu,
} from 'lucide-react'

import { useAuth } from '@/features/auth/AuthProvider'
import { navFor, ROLE_LABEL } from '@/components/navigation/nav'
import { StatusBar } from '@/components/pwa/StatusBar'
import { PwaPrompts } from '@/components/pwa/PwaPrompts'

export function AppShell() {
  const { profile, signOut } = useAuth()
  const [moreOpen, setMoreOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  if (!profile) return null

  const navigation = navFor(profile.role)

  const primaryItems = navigation
    .filter((item) => item.primary)
    .slice(0, 4)

  const secondaryItems = navigation.filter(
    (item) => !primaryItems.some((primary) => primary.to === item.to)
  )

  const handleSignOut = async () => {
    setMoreOpen(false)
    await signOut()
  }

  return (
    <div className="min-h-screen bg-paper text-ink">

      {/* DESKTOP SIDEBAR OVERLAY */}
      <div
        className={`fixed inset-0 z-40 hidden bg-black/30 transition-opacity duration-300 lg:block ${
          sidebarOpen ? 'visible opacity-100' : 'invisible opacity-0 pointer-events-none'
        }`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* DESKTOP SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 hidden w-72 flex-col border-r border-line bg-surface shadow-xl transition-transform duration-300 ease-in-out lg:flex ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >

        {/* BRANDING */}
        <div className="border-b border-line px-6 py-8">
          <div className="flex flex-col items-start">

            <img
              src="/logo.jpg"
              alt="HELM Logo"
              className="h-44 w-44 object-contain"
            />

            <h1 className="mt-5 text-sm font-semibold uppercase tracking-[0.16em] text-ink">
              Executive Management
            </h1>

            <p className="mt-2 text-[10px] font-medium tracking-wide text-muted">
              HELM · Lead with clarity.
            </p>

          </div>
        </div>

        {/* SIDEBAR NAVIGATION */}
        <div className="flex-1 overflow-y-auto px-4 py-5">

          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                      isActive
                        ? 'bg-paper text-ink shadow-sm'
                        : 'text-muted hover:bg-paper hover:text-ink'
                    }`
                  }
                >
                  <Icon size={18} strokeWidth={1.8} />

                  <span className="flex-1">
                    {item.label}
                  </span>

                  <ChevronRight
                    size={14}
                    className="opacity-0 transition group-hover:opacity-50"
                  />
                </NavLink>
              )
            })}
          </nav>
        </div>

        {/* PROFILE AND SIGN OUT */}
        <div className="border-t border-line p-4">

          <div className="mb-3 flex items-center gap-3 rounded-xl bg-paper p-3">

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
              {profile.full_name?.charAt(0)?.toUpperCase() || 'U'}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {profile.full_name}
              </p>

              <p className="text-xs text-muted">
                {ROLE_LABEL[profile.role]}
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted transition hover:bg-paper hover:text-red-600"
          >
            <LogOut size={18} />
            Sign out
          </button>

        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex min-h-screen min-w-0 flex-col">

        <StatusBar />

        {/* DESKTOP SIDEBAR TOGGLE - FIXED AT SIDEBAR EDGE */}
        <button
          type="button"
          onClick={() => setSidebarOpen((open) => !open)}
          aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          aria-expanded={sidebarOpen}
          title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          className={`fixed left-3 top-16 z-[60] hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink shadow-md transition-all duration-300 hover:bg-paper lg:flex ${
            sidebarOpen ? 'left-[17rem]' : 'left-3'
          }`}
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={21} />}
        </button>

        {/* MOBILE HEADER */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">

          <div className="flex items-center gap-3">

            <img
              src="/logo.jpg"
              alt="HELM"
              className="h-10 w-10 object-contain"
            />

            <div>
              <h1 className="text-sm font-semibold uppercase tracking-wide text-ink">
                Executive Management
              </h1>

              <p className="mt-1 text-[9px] text-muted">
                HELM · Lead with clarity.
              </p>
            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}
        <main className="min-w-0 flex-1 pb-24 lg:pb-0">
          <Outlet />
        </main>

        {/* MOBILE BOTTOM NAVIGATION */}
        <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">

          <div className="grid grid-cols-5">

            {primaryItems.map((item) => {
              const Icon = item.icon

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-1 py-3 text-[10px] font-medium transition ${
                      isActive ? 'text-ink' : 'text-muted'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={19}
                        strokeWidth={isActive ? 2.4 : 1.7}
                      />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              )
            })}

            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-3 text-[10px] font-medium text-muted"
            >
              <MoreHorizontal size={20} />
              More
            </button>

          </div>
        </nav>

        {/* MOBILE MORE MENU */}
        {moreOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">

            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMoreOpen(false)}
              className="absolute inset-0 bg-black/40"
            />

            <div className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-line bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-5">

              {/* MENU HEADER */}
              <div className="mb-5 flex items-center justify-between">

                <div>
                  <h2 className="text-lg font-bold text-ink">
                    Executive Management
                  </h2>

                  <p className="mt-1 text-[10px] text-muted">
                    HELM · Lead with clarity.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="rounded-full p-2 text-muted hover:bg-paper"
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>

              </div>

              {/* PROFILE */}
              <div className="mb-5 flex items-center gap-3 rounded-2xl bg-paper p-4">

                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
                  {profile.full_name?.charAt(0)?.toUpperCase() || 'U'}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {profile.full_name}
                  </p>

                  <p className="text-xs text-muted">
                    {ROLE_LABEL[profile.role]}
                  </p>
                </div>

              </div>

              {/* OTHER NAVIGATION */}
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
                All sections
              </p>

              <div className="space-y-1">
                {secondaryItems.map((item) => {
                  const Icon = item.icon

                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMoreOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
                          isActive
                            ? 'bg-paper text-ink'
                            : 'text-muted hover:bg-paper hover:text-ink'
                        }`
                      }
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </NavLink>
                  )
                })}
              </div>

              {/* SIGN OUT */}
              <div className="mt-5 border-t border-line pt-4">

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-red-600 hover:bg-paper"
                >
                  <LogOut size={18} />
                  Sign out
                </button>

              </div>

              <p className="mt-5 text-center text-[10px] text-muted">
                HELM · Lead with clarity.
              </p>

            </div>
          </div>
        )}

        {/* PWA PROMPTS */}
        <PwaPrompts />

      </div>
    </div>
  )
}

export default AppShell
