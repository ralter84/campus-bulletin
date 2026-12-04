import React from 'react'
import { PhotoCarouselControls, usePhotoCarousel } from './PhotoCarousel.jsx'

const slides = ['/campus-login-walkway.jpg', '/campus-login-courtyard.jpg']

export default function CampusBackdrop({ children, controlsAbove = false }) {
  const carousel = usePhotoCarousel(slides.length)
  const controls = (
    <div className={'mx-auto flex max-w-6xl justify-end ' + (controlsAbove ? 'mb-3' : 'mt-3')}>
      <PhotoCarouselControls label="Background photos" carousel={carousel} />
    </div>
  )

  return (
    <div className="relative isolate">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-campus-green">
        {slides.map((src, index) => (
          <img
            key={src}
            src={src}
            alt=""
            fetchPriority={index === 0 ? 'high' : 'low'}
            className={'absolute inset-0 size-full object-cover transition-opacity duration-700 motion-reduce:transition-none ' +
              (index === carousel.active ? 'opacity-100' : 'opacity-0')}
          />
        ))}
        <div className="absolute inset-0 bg-campus-green/35" />
      </div>

      {controlsAbove && controls}
      {children}
      {!controlsAbove && controls}
    </div>
  )
}
