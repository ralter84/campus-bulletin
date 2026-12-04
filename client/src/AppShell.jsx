
import React from 'react'
import { Link, NavLink } from 'react-router'

const tabClass = 'border-transparent aria-[current=page]:border-campus-gold'

export function BulletinNav({ user, homePath, compact = false, onLogout, loggingOut }) {
  const navTabClass = tabClass + (compact ? ' border-b-2 py-1.5' : ' border-b-4 py-2')

  return (
    <header className={'bulletin-header z-10 flex flex-wrap items-center justify-between bg-campus-green pr-5 pl-10 text-campus-cream sm:px-12 ' +
      (compact ? 'gap-x-5 gap-y-1.5 py-2.5' : 'gap-x-8 gap-y-4 py-4')}>
      <Link className="flex items-center gap-4" to={user ? homePath : '/login'}>
        {!compact && <span className="text-3xl text-campus-gold" aria-hidden="true">{'\u{1F3DB}\uFE0E'}</span>}
        <span className={'headline ' + (compact ? 'text-lg sm:text-xl' : 'border-l border-campus-cream/60 pl-4 text-xl sm:text-2xl')}>
          Event Registration
        </span>
      </Link>

      {user && (
        <div className={'flex w-full min-w-0 flex-wrap items-center gap-y-2 font-bold sm:w-auto ' + (compact ? 'gap-x-4 text-xs' : 'gap-x-6 text-sm')}>
          <nav aria-label="Main navigation" className={'flex uppercase ' + (compact ? 'gap-3' : 'gap-5')}>
            {user.role === 'ADMIN' ? (
              <NavLink to="/admin" end className={navTabClass}>Admin</NavLink>
            ) : (
              <>
                <NavLink to="/events" className={navTabClass}>Events</NavLink>
                <NavLink to="/my-registrations" className={navTabClass}>My Registrations</NavLink>
              </>
            )}
          </nav>
          <details className="group relative ml-auto min-w-0">
            <summary className="flex cursor-pointer list-none items-center gap-3 border-l border-campus-cream/50 py-2 pl-4 focus-visible:outline-2 focus-visible:outline-campus-gold [&::-webkit-details-marker]:hidden">
              <span className="max-w-52 truncate">{user.fullName}</span>
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rotate-45 border-r border-b border-current group-open:-rotate-135"
              />
            </summary>
            <div className="absolute top-full right-0 mt-2 min-w-40 border border-campus-green bg-campus-cream text-campus-green">
              <button
                type="button"
                onClick={onLogout}
                disabled={loggingOut}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left whitespace-nowrap hover:bg-campus-green/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-campus-green disabled:opacity-60"
              >
                <span aria-hidden="true" className="relative h-4 w-5 shrink-0">
                  <span className="absolute inset-y-0 left-0 w-2.5 border border-r-0 border-current" />
                  <span className="absolute inset-y-0 right-0 leading-4">→</span>
                </span>
                {loggingOut ? 'Logging out…' : 'Log out'}
              </button>
            </div>
          </details>
        </div>
      )}
    </header>
  )
}

export function BulletinFooter() {
  return <footer aria-hidden="true" className="bulletin-footer h-3 bg-campus-green" />
}
