
import React, { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, useApi } from './api.js'
import { actionClass, formatTime, inputClass, RequestState } from './ui.jsx'

export default function AdminCheckIn() {
  const { data, error, loading, reload } = useApi('/api/admin/events')
  const [selection, setSelection] = useState('')
  const events = data?.events.filter((event) => event.status === 'PUBLISHED') ?? []
  const eventId = selection || String(events[0]?.id ?? '')

  return (
    <section aria-labelledby="check-in-title" className="mx-auto max-w-3xl px-6 py-8 sm:px-8">
      <Link to="/admin" className="font-bold underline">Back to admin dashboard</Link>
      <h1 id="check-in-title" className="headline mt-4 border-b border-campus-green pb-3 text-4xl sm:text-5xl">
        Event Check-In
      </h1>

      {loading || error ? (
        <div className="mt-4"><RequestState loading={loading} error={error} retry={reload} /></div>
      ) : events.length === 0 ? (
        <p className="mt-4">Publish an event before checking in attendees.</p>
      ) : (
        <>
          <label htmlFor="check-in-event" className="mt-5 block text-sm font-extrabold tracking-wider uppercase">Event</label>
          <select id="check-in-event" className={inputClass} value={eventId} onChange={(event) => setSelection(event.target.value)}>
            {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
          </select>
          <CheckInPanel key={eventId} eventId={eventId} />
        </>
      )}
    </section>
  )
}

function CheckInPanel({ eventId }) {
  const path = '/api/admin/events/' + eventId + '/check-ins'
  const recent = useApi(path)
  const [reference, setReference] = useState('')
  const [result, setResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [scanning, setScanning] = useState(false)
  const inFlight = useRef(false)
  const input = useRef(null)

  async function submit(code) {
    if (inFlight.current) return
    inFlight.current = true
    setScanning(false)
    setSubmitting(true)
    setResult(null)
    try {
      const data = await api(path, { method: 'POST', body: { referenceCode: code } })
      setResult({ success: true, message: data.message })
      setReference('')
      recent.reload()
    } catch (error) {
      const message = error.code === 'ALREADY_CHECKED_IN' && error.checkedInAt
        ? error.message + ' Check-in time: ' + formatTime(error.checkedInAt) + '.'
        : error.message
      setResult({ success: false, message })
      input.current?.focus()
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <>
      {scanning ? (
        <CameraScanner onScan={submit} onClose={() => setScanning(false)} />
      ) : (
        <button
          type="button"
          disabled={submitting}
          onClick={() => { setResult(null); setScanning(true) }}
          className="mt-5 w-full border border-campus-green bg-campus-green px-4 py-3 font-extrabold tracking-wider text-campus-cream uppercase disabled:opacity-50"
        >
          Scan QR
        </button>
      )}
      <div className="my-4 flex items-center gap-3 text-sm font-extrabold">
        <span aria-hidden="true" className="h-px flex-1 bg-campus-green/50" />
        <span>OR</span>
        <span aria-hidden="true" className="h-px flex-1 bg-campus-green/50" />
      </div>
      <form onSubmit={(event) => { event.preventDefault(); submit(reference) }}>
        <label htmlFor="ticket-reference" className="block text-sm font-extrabold tracking-wider uppercase">
          Ticket Reference
        </label>
        <div className="mt-2 flex flex-wrap items-stretch gap-3">
          <input
            ref={input}
            id="ticket-reference"
            type="text"
            required
            maxLength={100}
            autoComplete="off"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="Enter ticket reference"
            className={inputClass + ' mt-0 min-w-48 flex-1'}
          />
          <button type="submit" disabled={submitting} className={actionClass + ' headline text-xl'}>
            {submitting ? 'Checking…' : 'Check In'}
          </button>
        </div>
      </form>
      {result && (
        <p className={'mt-4 border p-3 font-bold ' + (result.success ? 'border-campus-green' : 'border-red-800 text-red-800')} role={result.success ? 'status' : 'alert'}>
          {result.message}
        </p>
      )}
      <h2 id="recent-check-ins" className="headline mt-8 text-3xl">Recent Check-Ins</h2>
      <div className="mt-3 overflow-x-auto">
        {recent.loading || recent.error ? (
          <RequestState loading={recent.loading} error={recent.error} retry={recent.reload} />
        ) : (
          <table aria-labelledby="recent-check-ins" className="w-full text-left text-sm">
            <thead className="bg-campus-green/15 uppercase">
              <tr>
                <th scope="col" className="px-3 py-2">Attendee</th>
                <th scope="col" className="px-3 py-2">Ticket Reference</th>
                <th scope="col" className="px-3 py-2">Check-In Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-campus-green/25">
              {recent.data.checkIns.length === 0 ? (
                <tr><td colSpan={3} className="p-4 text-center">No check-ins yet.</td></tr>
              ) : recent.data.checkIns.map((registration) => (
                <tr key={registration.id}>
                  <td className="p-3">{registration.formData.fullName ?? registration.user.fullName}</td>
                  <td className="p-3 font-mono">{registration.referenceCode}</td>
                  <td className="p-3">{formatTime(registration.checkedInAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

function CameraScanner({ onScan, onClose }) {
  const readerId = useId()
  const onScanRef = useRef(onScan)
  const [cameraError, setCameraError] = useState('')
  const [starting, setStarting] = useState(true)

  useEffect(() => { onScanRef.current = onScan }, [onScan])

  useEffect(() => {
    let scanner
    let disposed = false
    let received = false

    async function start() {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode')
        if (disposed) return
        scanner = new Html5Qrcode(readerId, { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE] })
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 8 },
          (decoded) => {
            if (disposed || received) return
            received = true
            onScanRef.current(decoded)
          },
          () => {},
        )
      } catch {
        if (!disposed) setCameraError('Could not open the camera. Check camera permission or enter the ticket reference.')
      } finally {
        if (!disposed) setStarting(false)
      }
    }

    const ready = start()
    return () => {
      disposed = true
      void ready.then(async () => {
        if (scanner?.isScanning) await scanner.stop()
        if (document.getElementById(readerId)) scanner?.clear()
      }).catch(() => {})
    }
  }, [readerId])

  return (
    <div className="mt-5 border border-campus-green/40 p-3">
      {starting && <p role="status">Starting camera…</p>}
      {cameraError && <p role="alert" className="text-red-800">{cameraError}</p>}
      <div id={readerId} className="mx-auto max-w-md" />
      <button type="button" className="mt-3 font-bold underline" onClick={onClose}>Close scanner</button>
    </div>
  )
}
