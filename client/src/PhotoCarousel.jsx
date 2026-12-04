import React, { useEffect, useState } from 'react'

const photoDelay = 8000
const controlClass = 'min-h-11 min-w-11 px-3 hover:bg-campus-cream/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-campus-gold'

function slideAfter(index, distance, count) {
  return (index + distance + count) % count
}

export function usePhotoCarousel(count) {
  const [index, setIndex] = useState(0)
  const [rotating, setRotating] = useState(false)
  const active = count > 0 ? index % count : 0

  useEffect(() => {
    if (count < 2) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    function matchMotionPreference() {
      setRotating(!preference.matches)
    }

    matchMotionPreference()
    preference.addEventListener('change', matchMotionPreference)
    return () => preference.removeEventListener('change', matchMotionPreference)
  }, [count])

  useEffect(() => {
    if (!rotating || count < 2) return
    const timer = window.setTimeout(() => setIndex(slideAfter(active, 1, count)), photoDelay)
    return () => window.clearTimeout(timer)
  }, [active, count, rotating])

  function selectPhoto(distance) {
    setRotating(false)
    setIndex((current) => slideAfter(current, distance, count))
  }

  return { active, rotating, selectPhoto, toggleRotation: () => setRotating((value) => !value) }
}

export function PhotoCarouselControls({ label, carousel }) {
  const { rotating, selectPhoto, toggleRotation } = carousel

  return (
    <div role="group" aria-label={label} className="inline-flex divide-x divide-campus-cream/45 border border-campus-cream/70 bg-campus-green text-sm font-bold text-campus-cream">
      <button type="button" className={controlClass} onClick={() => selectPhoto(-1)} aria-label="Previous photo">
        ‹
      </button>
      <button type="button" className={controlClass} onClick={toggleRotation}>
        {rotating ? 'Pause photos' : 'Play photos'}
      </button>
      <button type="button" className={controlClass} onClick={() => selectPhoto(1)} aria-label="Next photo">
        ›
      </button>
    </div>
  )
}
