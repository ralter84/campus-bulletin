
import React from 'react'
import { Link } from 'react-router'
import { useApi } from './api.js'
import { actionClass, formatDate, registrationLabels, RequestState } from './ui.jsx'

export default function MyRegistrations() {
  const { data, error, loading, reload } = useApi('/api/registrations')
  const registrations = data?.registrations ?? []

  return (
    <section className="px-6 py-8 sm:px-8" aria-labelledby="registrations-title">
      <h1 id="registrations-title" className="headline border-b border-campus-green pb-3 text-4xl">
        My Registrations
      </h1>
      <div className="mt-5">
        {loading || error ? (
          <RequestState loading={loading} error={error} retry={reload} />
        ) : registrations.length === 0 ? (
          <>
            <p>You have no registrations yet.</p>
            <Link to="/events" className={actionClass + ' mt-4'}>Browse events</Link>
          </>
        ) : (
          <ul className="divide-y divide-campus-green/30">
            {registrations.map((registration) => (
              <li key={registration.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <h2 className="font-extrabold">{registration.event.title}</h2>
                  <p className="text-sm">{formatDate(registration.event.startsAt)} · {registration.event.venue}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <p>{registrationLabels[registration.status]}</p>
                  <Link to={'/my-registrations/' + registration.id} className="font-bold underline">
                    {registration.status === 'CONFIRMED' ? 'View ticket' : 'View registration'}
                    <span className="sr-only"> for {registration.event.title}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
