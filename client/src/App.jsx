
import React, { useEffect, useState } from 'react'
import { matchPath, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import AdminCheckIn from './AdminCheckIn.jsx'
import AdminDashboard, { AdminEventForm, AdminRegistrationIndex, AdminRegistrations } from './AdminEvents.jsx'
import AdminLayout from './AdminLayout.jsx'
import { BulletinFooter, BulletinNav } from './AppShell.jsx'
import CampusBackdrop from './CampusBackdrop.jsx'
import AuthPage from './AuthPage.jsx'
import { EventsPage } from './EventListings.jsx'
import EventDetail from './EventDetail.jsx'
import MyRegistrations from './MyRegistrations.jsx'
import RegistrationDetail from './RegistrationDetail.jsx'
import { api } from './api.js'
import { RequestState } from './ui.jsx'

function RequireRole({ user, role }) {
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/events'} replace />
  return <Outlet />
}

export default function App() {
  const { pathname } = useLocation()
  const [user, setUser] = useState(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    async function restoreSession() {
      try {
        const data = await api('/api/auth/me', { signal: controller.signal })
        if (!controller.signal.aborted) setUser(data.user)
      } catch (error) {
        if (!controller.signal.aborted && error.status !== 401) {
          setSessionError('Could not check your session. Make sure Express is running.')
        }
      } finally {
        if (!controller.signal.aborted) setLoadingSession(false)
      }
    }
    restoreSession()
    return () => controller.abort()
  }, [])

  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError('')
    try {
      await api('/api/auth/logout', { method: 'POST' })
      setUser(null)
    } catch {
      setLogoutError('Could not log out. Try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  const homePath = user?.role === 'ADMIN' ? '/admin' : '/events'
  const isAdminPage = user?.role === 'ADMIN' && Boolean(matchPath('/admin/*', pathname))

  const isEventsPage = Boolean(matchPath('/events', pathname))

  const shell = (
    <div className={isAdminPage ? 'mx-auto max-w-7xl border border-campus-green/20 bg-campus-cream' : 'mx-auto max-w-6xl overflow-hidden border border-campus-green/25 bg-campus-cream'}>
      {!isAdminPage && <BulletinNav user={user} homePath={homePath} compact={isEventsPage} onLogout={handleLogout} loggingOut={loggingOut} />}
      <main>
        {!isAdminPage && logoutError && <p role="alert" className="px-6 pt-4 font-bold text-red-800">{logoutError}</p>}
        {loadingSession || sessionError ? (
          <div className="p-6">
            <RequestState
              loading={loadingSession}
              loadingText="Checking your session…"
              error={sessionError}
              retry={() => window.location.reload()}
            />
          </div>
        ) : (
          <Routes>
            <Route path="/login" element={user ? (
              <Navigate to={homePath} replace />
            ) : (
              <AuthPage key="login" onLogin={setUser} />
            )} />
            <Route path="/sign-up" element={user ? (
              <Navigate to={homePath} replace />
            ) : (
              <AuthPage key="sign-up" isSignUp />
            )} />

            <Route element={<RequireRole user={user} role="ATTENDEE" />}>
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:eventId" element={<EventDetail user={user} />} />
              <Route path="/my-registrations" element={<MyRegistrations />} />
              <Route path="/my-registrations/:registrationId" element={<RegistrationDetail />} />
            </Route>

            <Route element={<RequireRole user={user} role="ADMIN" />}>
              <Route path="/admin" element={
                <AdminLayout user={user} onLogout={handleLogout} loggingOut={loggingOut} logoutError={logoutError} />
              }>
                <Route index element={<AdminDashboard />} />
                <Route path="events" element={<AdminDashboard title="Events" />} />
                <Route path="events/new" element={<AdminEventForm />} />
                <Route path="events/:eventId/edit" element={<AdminEventForm />} />
                <Route path="events/:eventId/registrations" element={<AdminRegistrations />} />
                <Route path="registrations" element={<AdminRegistrationIndex />} />
                <Route path="check-in" element={<AdminCheckIn />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to={user ? homePath : '/login'} replace />} />
          </Routes>
        )}
      </main>
      {!isAdminPage && <BulletinFooter />}
    </div>
  )

  const isAuthPage = matchPath('/login', pathname) || matchPath('/sign-up', pathname)
  if (isEventsPage || (!user && isAuthPage)) {
    return <CampusBackdrop controlsAbove={isEventsPage}>{shell}</CampusBackdrop>
  }
  return shell
}
