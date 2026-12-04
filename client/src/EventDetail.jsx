
import React, { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api, useApi } from './api.js'
import { actionClass, eventPhotoUrls, Field, formatDate, formatPrice, registrationLabels, RequestState } from './ui.jsx'

const unavailable = {
  EVENT_CLOSED: 'Registration is closed for this event.',
  EVENT_FULL: 'This event is full.',
}

export default function EventDetail({ user }) {
  const { eventId } = useParams()
  const [searchParams] = useSearchParams()
  const { data, error, loading, reload } = useApi('/api/events/' + eventId)

  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <Link to="/events" className="font-bold underline">Back to events</Link>
      {loading || error ? (
        <div className="mt-4"><RequestState loading={loading} error={error} retry={reload} /></div>
      ) : (
        <EventRegistration key={eventId} data={data} user={user} openRegistration={searchParams.get('register') === '1'} />
      )}
    </section>
  )
}

function EventRegistration({ data, user, openRegistration }) {
  const { event, registration, availability } = data
  const coverPhoto = eventPhotoUrls(event)[0]
  const navigate = useNavigate()
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const unavailableCode = unavailable[error?.code] ? error.code : availability

  async function register(eventSubmit) {
    eventSubmit.preventDefault()
    if (submitting) return
    const body = Object.fromEntries(new FormData(eventSubmit.currentTarget))
    setSubmitting(true)
    setError(null)
    try {
      const result = await api('/api/registrations/events/' + event.id, { method: 'POST', body })
      navigate('/my-registrations/' + result.registration.id)
    } catch (failure) {
      if (failure.code === 'ALREADY_REGISTERED') {
        navigate('/my-registrations/' + failure.registrationId)
      } else {
        setError(failure)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <h1 className="headline mt-4 border-b border-campus-green pb-3 text-4xl">{event.title}</h1>
      {coverPhoto && <img src={coverPhoto} alt="" className="mt-4 max-h-80 w-full object-cover" />}
      <p className="mt-4 whitespace-pre-line">{event.description}</p>
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="font-bold">When</dt><dd>{formatDate(event.startsAt)}</dd>
        <dt className="font-bold">Where</dt><dd>{event.venue}</dd>
        <dt className="font-bold">Price</dt><dd>{formatPrice(event.priceCents)}</dd>
        <dt className="font-bold">Registration closes</dt><dd>{formatDate(event.registrationClosesAt)}</dd>
      </dl>

      {registration ? (
        <div className="mt-6 border-t border-campus-green/40 pt-4">
          <p>Your existing registration is {registrationLabels[registration.status].toLowerCase()}.</p>
          <Link to={'/my-registrations/' + registration.id} className={actionClass + ' mt-3'}>
            View registration
          </Link>
        </div>
      ) : unavailable[unavailableCode] ? (
        <p className="mt-6 border-t border-campus-green/40 pt-4 font-bold" role="status">
          {unavailable[unavailableCode]}
        </p>
      ) : openRegistration || showForm ? (
        <form className="mt-6 max-w-md space-y-4 border-t border-campus-green/40 pt-4" onSubmit={register}>
          <h2 className="headline text-2xl">Registration details</h2>
          <Field label="Full name" name="fullName" defaultValue={user.fullName} required maxLength={100} autoComplete="name" autoFocus={openRegistration} errors={error?.fields} />
          <Field label="Email" name="email" defaultValue={user.email} type="email" required maxLength={254} autoComplete="email" errors={error?.fields} />
          {error && <p role="alert" className="text-red-800">{error.message}</p>}
          <button type="submit" className={actionClass} disabled={submitting}>
            {submitting ? 'Submitting…' : event.priceCents > 0 ? 'Continue to payment' : 'Confirm registration'}
          </button>
        </form>
      ) : (
        <button type="button" className={actionClass + ' mt-6'} onClick={() => setShowForm(true)}>
          Register
        </button>
      )}
    </>
  )
}
