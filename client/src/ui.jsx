
import React from 'react'

export const actionClass = 'inline-block border border-campus-gold bg-campus-gold px-4 py-2 font-bold disabled:cursor-not-allowed disabled:opacity-50'
export const inputClass = 'mt-1 block w-full border border-campus-green/50 bg-white px-3 py-2'
export const campusTimeZone = 'Asia/Manila'

const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: campusTimeZone,
})
const time = new Intl.DateTimeFormat('en-PH', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: campusTimeZone,
})
const price = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })

export const formatDate = (value) => dateTime.format(new Date(value))
export const formatTime = (value) => time.format(new Date(value))
export const formatPrice = (cents) => cents ? price.format(cents / 100) : 'Free'

export function eventPhotoUrls(event) {
  return [...new Set([event.imageUrl, ...(event.additionalImageUrls ?? [])].filter(Boolean))]
}

export const registrationLabels = {
  PENDING_PAYMENT: 'Pending payment',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
}

export function RequestState({ loading, error, retry, loadingText = 'Loading…' }) {
  if (loading) return <p role="status">{loadingText}</p>
  if (!error) return null
  return (
    <div>
      <p role="alert" className="text-red-800">{error}</p>
      {retry && <button type="button" className={actionClass + ' mt-3'} onClick={retry}>Try again</button>}
    </div>
  )
}

export function Field({ label, name, errors, as: Input = 'input', ...props }) {
  const messages = errors?.[name]
  return (
    <label className="block text-sm font-bold">
      {label}
      <Input
        className={inputClass + ' font-normal'}
        name={name}
        aria-invalid={messages?.length ? true : undefined}
        aria-describedby={messages?.length ? name + '-error' : undefined}
        {...props}
      />
      {messages?.length > 0 && (
        <span id={name + '-error'} className="mt-1 block text-red-800">{messages.join(' ')}</span>
      )}
    </label>
  )
}
