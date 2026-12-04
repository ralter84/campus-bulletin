
import React, { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api, useApi } from './api.js'
import { actionClass, campusTimeZone, eventPhotoUrls, Field, formatDate, inputClass, registrationLabels, RequestState } from './ui.jsx'

const path = '/api/admin/events'
const inputDateTime = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: campusTimeZone,
})

function dateInput(value) {
  if (!value) return undefined
  const parts = Object.fromEntries(inputDateTime.formatToParts(new Date(value)).map(({ type, value }) => [type, value]))
  return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute
}

function toEventDate(input, existing) {
  if (existing && input === dateInput(existing)) return existing
  return input + ':00+08:00'
}

export default function AdminDashboard({ title = 'Dashboard' }) {
  const { data, error, loading, reload } = useApi(path)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const events = data?.events ?? []
  const search = query.trim().toLowerCase()
  const visibleEvents = events.filter((event) => (
    event.title.toLowerCase().includes(search) || event.venue.toLowerCase().includes(search)
  ))

  async function changePublication(eventId, body) {
    if (saving) return
    setSaving(true)
    setActionError('')
    try {
      await api(path + '/' + eventId + '/publication', { method: 'PATCH', body })
      reload()
    } catch (failure) {
      setActionError(failure.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="px-5 py-7 sm:px-8 sm:py-9">
      <h1 className="headline text-4xl">{title}</h1>

      <div className="mt-5 mb-7 flex flex-col items-stretch gap-4 sm:flex-row sm:items-center">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search events</span>
          <input
            type="search"
            placeholder="Search events…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded-full border border-campus-green/25 bg-white px-4 py-2.5 text-sm placeholder:text-campus-green/65 focus-visible:outline-2 focus-visible:outline-campus-green"
          />
        </label>
        <Link to="/admin/events/new" className={actionClass + ' shrink-0 text-center text-sm sm:px-6'}>
          <span aria-hidden="true">+ </span>Create event
        </Link>
      </div>

      {actionError && <p role="alert" className="mb-3 text-red-800">{actionError}</p>}
      {loading || error ? (
        <RequestState loading={loading} error={error} retry={reload} loadingText="Loading events…" />
      ) : (
        <div role="region" aria-label="Events table" tabIndex={0} className="overflow-x-auto border border-campus-green/20 focus-visible:outline-2 focus-visible:outline-campus-green">
          <table className="w-full min-w-[43rem] table-fixed text-left text-sm">
            <colgroup>
              <col className="w-[35%]" />
              <col className="w-[19%]" />
              <col className="w-[20%]" />
              <col className="w-[26%]" />
            </colgroup>
            <thead className="bg-campus-green text-xs uppercase text-campus-cream">
              <tr>
                {['Event', 'Date', 'Status', 'Actions'].map((column) => (
                  <th key={column} scope="col" className="px-3 py-3 first:pl-4">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-campus-green/15 bg-white">
              {visibleEvents.map((event) => (
                <tr key={event.id}>
                  <th scope="row" className="px-3 py-3 pl-4 font-normal">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={eventPhotoUrls(event)[0] || '/campus-hero.jpg'}
                        alt=""
                        width={72}
                        height={48}
                        loading="lazy"
                        className="h-12 w-[4.5rem] shrink-0 rounded-sm bg-campus-green object-cover"
                      />
                      <div className="min-w-0">
                        <span className="block font-extrabold break-words">{event.title}</span>
                        <span title={event.venue} className="block truncate text-xs">{event.venue}</span>
                      </div>
                    </div>
                  </th>
                  <td className="px-3 py-3 text-xs">
                    <time dateTime={event.startsAt}>{formatDate(event.startsAt)}</time>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <span className={'rounded-full px-2.5 py-1 text-xs font-bold ' +
                        (event.status === 'PUBLISHED' ? 'bg-green-100' : 'bg-campus-cream')}>
                        {event.status === 'PUBLISHED' ? 'Published' : 'Draft'}
                      </span>
                      {event.isFeatured && (
                        <span className="rounded-full bg-campus-gold px-2.5 py-1 text-xs font-bold">Featured</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-start gap-x-3 gap-y-1 text-xs font-bold">
                      <Link to={'/admin/events/' + event.id + '/edit'} className="py-2 underline">
                        Edit<span className="sr-only"> {event.title}</span>
                      </Link>
                      <Link to={'/admin/events/' + event.id + '/registrations'} className="py-2 underline">
                        Registrations<span className="sr-only"> for {event.title}</span>
                      </Link>
                      <details>
                        <summary aria-label={'More actions for ' + event.title} className="grid size-8 cursor-pointer list-none place-items-center border border-campus-green/25 hover:bg-campus-green/5 [&::-webkit-details-marker]:hidden">
                          <span aria-hidden="true">···</span>
                        </summary>
                        <div className="mt-1 grid border border-campus-green/25 bg-campus-cream">
                          {event.status === 'DRAFT' && (
                            <button type="button" disabled={saving} className="border-b border-campus-green/25 px-2 py-2 text-left hover:bg-campus-green/5 disabled:opacity-50" onClick={() => changePublication(event.id, { status: 'PUBLISHED' })}>
                              Publish
                            </button>
                          )}
                          <button type="button" disabled={saving} className="px-2 py-2 text-left hover:bg-campus-green/5 disabled:opacity-50" onClick={() => changePublication(event.id, { isFeatured: !event.isFeatured })}>
                            {event.isFeatured ? 'Remove feature' : 'Feature'}
                          </button>
                        </div>
                      </details>
                    </div>
                  </td>
                </tr>
              ))}
              {visibleEvents.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-campus-green/75">
                    {events.length === 0 ? 'No events yet. Create an event to get started.' : 'No events match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function AdminEventForm() {
  const { eventId } = useParams()
  const { data, error, loading, reload } = useApi(eventId ? path + '/' + eventId : null)

  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <Link to="/admin" className="font-bold underline">Back to admin dashboard</Link>
      <h1 className="headline mt-4 border-b border-campus-green pb-3 text-4xl">{eventId ? 'Edit event' : 'Create event'}</h1>
      <div className="mt-4">
        {loading || error ? <RequestState loading={loading} error={error} retry={reload} /> : (
          <EventForm key={eventId ?? 'new'} existing={data?.event} />
        )}
      </div>
    </section>
  )
}

function EventForm({ existing }) {
  const navigate = useNavigate()
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const fields = error?.fields

  async function save(event) {
    event.preventDefault()
    if (saving) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const body = {
      ...values,
      capacity: Number(values.capacity),
      priceCents: Math.round(Number(values.priceCents) * 100),
      startsAt: toEventDate(values.startsAt, existing?.startsAt),
      registrationClosesAt: toEventDate(values.registrationClosesAt, existing?.registrationClosesAt),
      imageUrl: values.imageUrl.trim() || null,
      additionalImageUrls: values.additionalImageUrls.split(/\r?\n/).map((url) => url.trim()).filter(Boolean),
    }
    setError(null)
    setSaving(true)
    try {
      await api(existing ? path + '/' + existing.id : path, { method: existing ? 'PUT' : 'POST', body })
      navigate('/admin')
    } catch (failure) {
      setError(failure)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Field label="Title" name="title" required maxLength={150} defaultValue={existing?.title} errors={fields} />
      <Field label="Description" name="description" as="textarea" required rows={4} maxLength={5000} defaultValue={existing?.description} errors={fields} />
      <Field label="Venue" name="venue" required maxLength={200} defaultValue={existing?.venue} errors={fields} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts (Manila time)" name="startsAt" type="datetime-local" required defaultValue={dateInput(existing?.startsAt)} errors={fields} />
        <Field label="Registration closes (Manila time)" name="registrationClosesAt" type="datetime-local" required defaultValue={dateInput(existing?.registrationClosesAt)} errors={fields} />
        <Field label="Capacity" name="capacity" type="number" required min={1} max={2147483647} defaultValue={existing?.capacity} errors={fields} />
        <Field label="Price (₱)" name="priceCents" type="number" min={0} max={21474836.47} step={0.01} defaultValue={(existing?.priceCents ?? 0) / 100} errors={fields} />
      </div>
      <Field label="Cover photo URL (optional)" name="imageUrl" type="url" maxLength={2048} defaultValue={existing?.imageUrl ?? ''} errors={fields} />
      <Field
        label="Additional photo URLs (one per line)"
        name="additionalImageUrls"
        as="textarea"
        rows={4}
        defaultValue={existing?.additionalImageUrls?.join('\n')}
        errors={fields}
      />
      {error && <p role="alert" className="text-red-800">{error.message}</p>}
      <button type="submit" disabled={saving} className={actionClass}>
        {saving ? 'Saving…' : existing ? 'Save changes' : 'Create draft'}
      </button>
    </form>
  )
}

export function AdminRegistrationIndex() {
  const { data, error, loading, reload } = useApi(path)
  const [searchParams, setSearchParams] = useSearchParams()
  const events = data?.events ?? []
  const selectedEvent = events.find((event) => String(event.id) === searchParams.get('event')) ?? events[0]

  return (
    <section className="px-5 py-7 sm:px-8 sm:py-9">
      <h1 className="headline text-4xl">Registrations</h1>
      <div className="mt-5">
        {loading || error ? (
          <RequestState loading={loading} error={error} retry={reload} loadingText="Loading events…" />
        ) : selectedEvent ? (
          <>
            <label className="block max-w-md text-sm font-bold">
              Event
              <select
                className={inputClass + ' font-normal'}
                value={String(selectedEvent.id)}
                onChange={(event) => setSearchParams({ event: event.target.value })}
              >
                {events.map((event) => <option key={event.id} value={String(event.id)}>{event.title}</option>)}
              </select>
            </label>
            <div className="mt-5">
              <RegistrationsTable eventId={selectedEvent.id} />
            </div>
          </>
        ) : (
          <p>Create an event to view registrations here.</p>
        )}
      </div>
    </section>
  )
}

export function AdminRegistrations() {
  const { eventId } = useParams()

  return (
    <section className="px-5 py-7 sm:px-8 sm:py-9">
      <Link to="/admin" className="font-bold underline">Back to admin dashboard</Link>
      <h1 className="headline mt-4 border-b border-campus-green pb-3 text-4xl">Event Registrations</h1>
      <div className="mt-4">
        <RegistrationsTable eventId={eventId} showEventTitle />
      </div>
    </section>
  )
}

function RegistrationsTable({ eventId, showEventTitle = false }) {
  const { data, error, loading, reload } = useApi(path + '/' + eventId + '/registrations')
  if (loading || error) {
    return <RequestState loading={loading} error={error} retry={reload} loadingText="Loading registrations…" />
  }

  return (
    <>
      {showEventTitle && <h2 className="mb-3 font-extrabold">{data.event.title}</h2>}
      {data.registrations.length === 0 ? <p>No registrations for this event.</p> : (
        <div role="region" aria-label={'Registrations for ' + data.event.title} tabIndex={0} className="overflow-x-auto border border-campus-green/20 focus-visible:outline-2 focus-visible:outline-campus-green">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-campus-green text-xs uppercase text-campus-cream">
              <tr>
                {['Attendee', 'Email', 'Reference', 'Status', 'Checked in'].map((column) => (
                  <th className="px-3 py-3" key={column} scope="col">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-campus-green/20 bg-white">
              {data.registrations.map((registration) => (
                <tr key={registration.id}>
                  <td className="p-3">{registration.formData.fullName ?? registration.user.fullName}</td>
                  <td className="p-3">{registration.formData.email ?? registration.user.email}</td>
                  <td className="p-3 font-mono">{registration.referenceCode}</td>
                  <td className="p-3">{registrationLabels[registration.status]}</td>
                  <td className="p-3">{registration.checkedInAt ? formatDate(registration.checkedInAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
