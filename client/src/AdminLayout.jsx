import React from 'react'
import { Link, matchPath, Outlet, useLocation } from 'react-router'

const links = [
  { name: 'Dashboard', to: '/admin', section: 'dashboard' },
  { name: 'Events', to: '/admin/events', section: 'events' },
  { name: 'Registrations', to: '/admin/registrations', section: 'registrations' },
  { name: 'Check-in', to: '/admin/check-in', section: 'check-in' },
]

function currentSection(pathname) {
  if (matchPath('/admin/registrations', pathname) || matchPath('/admin/events/:eventId/registrations', pathname)) {
    return 'registrations'
  }
  if (matchPath('/admin/events/*', pathname)) return 'events'
  if (matchPath('/admin/check-in', pathname)) return 'check-in'
  return 'dashboard'
}

export default function AdminLayout({ user, onLogout, loggingOut, logoutError }) {
  const { pathname } = useLocation()
  const activeSection = currentSection(pathname)
  const initials = user.fullName.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('')

  return (
    <div className="admin-layout grid bg-campus-cream md:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="flex min-w-0 flex-col bg-campus-green text-campus-cream">
        <Link
          to="/admin"
          className="relative block px-6 pt-10 pb-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-campus-gold md:pt-20"
        >
          <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 size-14 bg-campus-gold [clip-path:polygon(0_0,100%_0,0_100%)] md:size-16" />
          <span className="headline relative block text-2xl leading-none">
            Event <span className="text-campus-gold md:block">Registration</span>
          </span>
        </Link>

        <nav aria-label="Admin navigation" className="grid grid-cols-2 gap-y-1 px-2 sm:grid-cols-4 md:grid-cols-1 md:px-0">
          {links.map(({ name, to, section }) => {
            const active = section === activeSection
            return (
              <Link
                key={section}
                to={to}
                aria-current={active ? 'page' : undefined}
                className={'border-l-4 px-4 py-2.5 text-sm hover:bg-campus-cream/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-campus-gold md:px-5 ' +
                  (active ? 'border-campus-gold bg-white/10 font-bold' : 'border-transparent')}
              >
                {name}
              </Link>
            )
          })}
        </nav>

        <details className="group relative mt-auto px-4 pt-3 pb-4 md:px-6 md:pt-8 md:pb-6">
          <summary className="flex cursor-pointer list-none items-center gap-3 focus-visible:outline-2 focus-visible:outline-campus-gold [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-campus-gold text-sm font-extrabold text-campus-green">{initials}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{user.fullName}</span>
              <span className="block text-xs text-campus-cream/80">Administrator</span>
            </span>
            <span aria-hidden="true" className="mr-1 size-2 shrink-0 rotate-45 border-r border-b group-open:-rotate-135" />
          </summary>
          <div className="absolute right-4 bottom-full left-4 z-10 border border-campus-green bg-campus-cream text-campus-green md:right-6 md:left-6">
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="block w-full px-3 py-2 text-left text-sm font-bold hover:bg-campus-green/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-campus-green disabled:opacity-60"
            >
              {loggingOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        </details>
      </aside>

      <div className="min-w-0">
        {logoutError && <p role="alert" className="px-5 pt-4 font-bold text-red-800 sm:px-8">{logoutError}</p>}
        <Outlet />
      </div>
    </div>
  )
}
