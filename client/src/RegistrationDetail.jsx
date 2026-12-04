
import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, useApi } from './api.js'
import { actionClass, formatDate, formatPrice, registrationLabels, RequestState } from './ui.jsx'

export default function RegistrationDetail() {
  const { registrationId } = useParams()
  return <RegistrationPage key={registrationId} registrationId={registrationId} />
}

function RegistrationPage({ registrationId }) {
  const path = '/api/registrations/' + registrationId
  const { data, error, loading, reload } = useApi(path)
  const [updatedRegistration, setUpdatedRegistration] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [paymentMessage, setPaymentMessage] = useState('')
  const [paymentError, setPaymentError] = useState('')
  const registration = updatedRegistration ?? data?.registration

  async function pay(event) {
    event.preventDefault()
    if (submitting) return
    const outcome = new FormData(event.currentTarget).get('outcome')
    setSubmitting(true)
    setPaymentError('')
    setPaymentMessage('')
    try {
      const result = await api(path + '/payment', { method: 'POST', body: { outcome } })
      setUpdatedRegistration(result.registration)
      if (result.registration.status === 'PENDING_PAYMENT') {
        setPaymentMessage('Payment was not verified. You can retry using the same registration.')
      }
    } catch (failure) {
      setPaymentError(failure.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <Link to="/my-registrations" className="font-bold underline">Back to my registrations</Link>
      {registration ? (
        <>
          <h1 className="headline mt-4 border-b border-campus-green pb-3 text-4xl">
            {registrationLabels[registration.status]}
          </h1>
          <h2 className="mt-4 text-xl font-extrabold">{registration.event.title}</h2>
          <p>{formatDate(registration.event.startsAt)} · {registration.event.venue}</p>
          {registration.status === 'CONFIRMED' && <Ticket referenceCode={registration.referenceCode} />}
          {registration.status === 'PENDING_PAYMENT' && (
            <form onSubmit={pay} className="mt-5 max-w-lg space-y-3 border border-campus-green/40 p-4">
              <h2 className="headline text-xl">Mock payment</h2>
              <p>Amount due {formatPrice(registration.payment.amountCents)}</p>
              <p>This is a simulation. No money is charged.</p>
              {registration.payment.attempts > 0 && (
                <p role="status">{paymentMessage || 'Payment is still pending. You can retry.'}</p>
              )}
              {paymentError && <p role="alert" className="text-red-800">{paymentError}</p>}
              <label className="block font-bold">
                Simulate payment result
                <select className="ml-3 border border-campus-green/50 bg-white p-2" name="outcome">
                  <option value="success">Verified</option>
                  <option value="failure">Unverified</option>
                </select>
              </label>
              <button type="submit" className={actionClass} disabled={submitting}>
                {submitting ? 'Verifying…' : registration.payment.attempts > 0 ? 'Retry payment' : 'Submit mock payment'}
              </button>
            </form>
          )}
        </>
      ) : (
        <div className="mt-4"><RequestState loading={loading} error={error} retry={reload} /></div>
      )}
    </section>
  )
}

function Ticket({ referenceCode }) {
  const [qr, setQr] = useState('')
  const [qrError, setQrError] = useState(false)

  useEffect(() => {
    let active = true
    async function renderTicket() {
      try {
        const { default: QRCode } = await import('qrcode')
        const image = await QRCode.toDataURL(referenceCode, { width: 220, margin: 3 })
        if (active) setQr(image)
      } catch {
        if (active) setQrError(true)
      }
    }
    renderTicket()
    return () => { active = false }
  }, [referenceCode])

  return (
    <div className="mt-5 max-w-lg border border-campus-green/40 p-4">
      <p className="font-bold">Ticket reference</p>
      <p className="font-mono break-all">{referenceCode}</p>
      {qr && <img className="mt-3" src={qr} width="220" height="220" alt="Ticket QR code" />}
      {qrError && <p role="status" className="mt-3">QR code unavailable. You can check in with the ticket reference.</p>}
      {!qr && !qrError && <p role="status" className="mt-3">Loading ticket QR code…</p>}
    </div>
  )
}
