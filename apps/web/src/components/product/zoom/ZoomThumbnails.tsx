import { useEffect, useRef } from 'react'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface ZoomThumbnailsProps {
  open: boolean
  name: string
  images: string[]
  activeIndex: number
  onSelect: (idx: number) => void
}

export function ZoomThumbnails({
  open,
  name,
  images,
  activeIndex,
  onSelect,
}: ZoomThumbnailsProps) {
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    if (!open) return
    thumbRefs.current[activeIndex]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    })
  }, [activeIndex, open])

  if (images.length <= 1) return null

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mt-4 flex max-w-full gap-2 overflow-x-auto pb-1 sm:gap-2.5"
    >
      {images.map((img, i) => (
        <button
          key={`${img}-modal-${i}`}
          ref={(el) => {
            thumbRefs.current[i] = el
          }}
          type="button"
          onClick={() => onSelect(i)}
          className={`h-14 w-14 aspect-square shrink-0 overflow-hidden rounded-xl border-2 transition-all sm:h-16 sm:w-16 ${
            i === activeIndex
              ? 'border-[#1FD37F] scale-105'
              : 'border-white/30 opacity-65 hover:opacity-100'
          }`}
        >
          <img
            src={optimizeImageUrl(img, IMAGE_WIDTHS.thumb)}
            alt={name}
            decoding="async"
            className="h-full w-full object-cover"
          />
        </button>
      ))}
    </div>
  )
}
