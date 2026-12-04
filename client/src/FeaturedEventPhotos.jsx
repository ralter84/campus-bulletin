import React from 'react'
import { PhotoCarouselControls, usePhotoCarousel } from './PhotoCarousel.jsx'
import { eventPhotoUrls } from './ui.jsx'

const fallback = '/campus-hero.jpg'

function showFallback({ currentTarget: image }) {
  if (image.getAttribute('src') !== fallback) image.src = fallback
}

export default function FeaturedEventPhotos({ event }) {
  const photos = eventPhotoUrls(event)
  if (!photos.length) photos.push(fallback)
  const carousel = usePhotoCarousel(photos.length)
  const { active } = carousel
  const previous = (active + photos.length - 1) % photos.length
  const next = (active + 1) % photos.length

  return (
    <div className="relative isolate h-56 overflow-hidden bg-campus-green/10 lg:h-full lg:min-h-48">
      {photos.map((src, index) => (
        (index === active || index === previous || index === next) && (
          <img
            key={src}
            src={src}
            alt=""
            decoding="async"
            fetchPriority={index === active ? 'auto' : 'low'}
            onError={showFallback}
            className={'absolute inset-0 size-full object-cover transition-opacity duration-700 motion-reduce:transition-none ' +
              (index === active ? 'z-10 opacity-100' : 'opacity-0')}
          />
        )
      ))}
      {photos.length > 1 && (
        <div className="absolute inset-x-2 bottom-2 z-10 flex justify-center">
          <PhotoCarouselControls label="Featured event photos" carousel={carousel} />
        </div>
      )}
    </div>
  )
}
