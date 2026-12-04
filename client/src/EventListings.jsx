import React from 'react'
import { Link } from 'react-router'
import { useApi } from './api.js'
import FeaturedEventPhotos from './FeaturedEventPhotos.jsx'
import { actionClass, campusTimeZone, eventPhotoUrls, formatTime, RequestState } from './ui.jsx'

const month = new Intl.DateTimeFormat('en-PH', { month: 'short', timeZone: campusTimeZone })
const day = new Intl.DateTimeFormat('en-PH', { day: '2-digit', timeZone: campusTimeZone })

export function EventsPage() {
  return (
    <>
      <section
        aria-labelledby="hero-title"
        className="relative isolate bg-campus-green px-5 pt-14 pb-24 text-campus-cream sm:px-10 sm:pt-16 sm:pb-28 lg:px-12 lg:pt-20 lg:pb-32"
      >
        <img
          src="/campus-hero.jpg"
          alt=""
          fetchPriority="high"
          className="absolute inset-0 -z-10 size-full object-cover object-[center_60%]"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-campus-green/65" />
        <div aria-hidden="true" className="absolute top-0 left-0 -z-10 h-[58%] w-[65%] bg-campus-gold [clip-path:polygon(0_0,100%_0,0_100%)] sm:w-[36%] lg:w-[27%]" />

        <h1 id="hero-title" aria-label="Campus Bulletin" className="headline text-[clamp(3.25rem,8vw,7rem)] leading-[0.9] drop-shadow-[0_2px_3px_rgba(16,59,40,0.72)]">
          <span className="block">Campus</span>
          <span className="block text-campus-gold">Bulletin</span>
        </h1>
        <p className="mt-4 text-[0.68rem] font-extrabold tracking-[0.24em] uppercase sm:text-xs">
          University Events &amp; Activities
        </p>
      </section>
      <EventListings />
    </>
  )
}

function EventDay({ startsAt, prominent = false }) {
  const date = new Date(startsAt)

  return (
    <time
      dateTime={startsAt}
      className={'flex shrink-0 flex-col justify-center uppercase ' + (prominent ?
        'min-h-[5rem] w-[4.5rem] bg-campus-green px-3 text-campus-cream sm:w-[5.5rem] sm:px-4' :
        'w-14 border-r border-campus-green/35 pr-3 text-center')}
    >
      <span className={'text-xs font-extrabold ' + (prominent ? 'text-campus-gold' : '')}>{month.format(date)}</span>
      <span className={'headline leading-none ' + (prominent ? 'text-4xl' : 'text-2xl')}>{day.format(date)}</span>
    </time>
  )
}

function FeaturedEvent({ event }) {
  const href = '/events/' + event.id
  const hasPhotos = eventPhotoUrls(event).length > 0

  return (
    <section
      aria-labelledby="featured-title"
      className={'relative z-0 -mt-14 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-4 border border-l-8 border-campus-green border-l-campus-gold bg-campus-cream p-4 sm:-mt-16 sm:gap-x-6 sm:p-6 lg:p-7 ' +
        (hasPhotos ? 'lg:grid-cols-[auto_minmax(0,1fr)_minmax(12rem,32%)]' : '')}
    >
      <div>
        <EventDay startsAt={event.startsAt} prominent />
        <p className="headline mt-2 w-fit bg-campus-gold py-1 pr-4 pl-2 text-xs [clip-path:polygon(0_0,100%_0,88%_100%,0_100%)]">
          Featured
        </p>
      </div>
      <div className="min-w-0">
        <h2 id="featured-title" className="headline text-2xl leading-tight wrap-break-word sm:text-3xl lg:text-4xl">
          {event.title}
        </h2>
        <p className="mt-2 line-clamp-3 text-sm">{event.description}</p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <p className="flex shrink-0 items-baseline gap-1.5">
            <span aria-hidden="true">◷</span>
            <time dateTime={event.startsAt}>{formatTime(event.startsAt)}</time>
          </p>
          <p className="flex min-w-0 items-baseline gap-1.5">
            <span aria-hidden="true">📍</span>
            <span className="wrap-break-word">{event.venue}</span>
          </p>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6">
          <Link to={href} className={actionClass + ' headline min-w-28 text-center text-lg'}>View event</Link>
          <Link
            to={href + '?register=1'}
            className="inline-block min-w-28 border border-campus-green px-4 py-2.5 text-center text-sm font-bold hover:bg-campus-green hover:text-campus-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-campus-green"
          >
            Register
          </Link>
        </div>
      </div>
      {hasPhotos && (
        <div className="col-span-2 min-w-0 self-stretch lg:col-span-1">
          <FeaturedEventPhotos key={event.id} event={event} />
        </div>
      )}
    </section>
  )
}

export default function EventListings() {
  const { data, error, loading, reload } = useApi('/api/events')
  const events = data?.events ?? []
  const featured = events.find((event) => event.isFeatured)
  const upcoming = events.filter((event) => event.id !== featured?.id)

  if (loading || error) {
    return <div className="px-5 py-8 sm:px-10 lg:px-12"><RequestState loading={loading} error={error} retry={reload} /></div>
  }

  return (
    <div className="px-5 pb-10 sm:px-10 lg:px-12">
      {featured && <FeaturedEvent event={featured} />}
      <section aria-labelledby="upcoming-events-title" className="pt-6 sm:pt-8">
        <h2 id="upcoming-events-title" className="headline border-b border-campus-green pb-2 text-2xl leading-none sm:text-3xl">
          Upcoming Events
        </h2>
        {upcoming.length === 0 ? (
          <p className="mt-4 text-sm">{featured ? 'No other upcoming events. Check back soon.' : 'No upcoming events yet. Check back soon.'}</p>
        ) : (
          <ul className="divide-y divide-campus-green/30">
            {upcoming.map((event) => (
              <li key={event.id}>
                <Link
                  to={'/events/' + event.id}
                  className="flex items-center gap-4 py-4 hover:bg-campus-green/5 focus-visible:outline-2 focus-visible:outline-campus-green"
                >
                  <EventDay startsAt={event.startsAt} />
                  <div className="min-w-0">
                    <h3 className="font-extrabold wrap-break-word">{event.title}</h3>
                    <p className="text-sm wrap-break-word">{formatTime(event.startsAt)} · {event.venue}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
