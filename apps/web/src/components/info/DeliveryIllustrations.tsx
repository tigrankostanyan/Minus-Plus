import { memo } from 'react'
import { useStoreConfig } from '~/context/StoreConfigContext'

export const DeliveryVanScene = memo(function DeliveryVanScene() {
  const { siteImages } = useStoreConfig()
  return (
    <div className="relative mx-auto w-full max-w-[520px] select-none lg:ml-auto lg:mr-0">
      {/* Handwritten-style Armenian caption anchored tightly to the image box right above the curved arrow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[18%] top-[7.5%] z-10 -rotate-6 text-center"
      >
        <span className="block font-serif text-[13px] font-bold italic leading-[1.2] tracking-[-0.01em] text-[#1D2B36] sm:text-[15.5px]">
          Մեր ձեռքերից՝
          <br />
          Ձեր դուռը
        </span>
      </div>

      <img
        src={siteImages.deliveryVan}
        alt="PlusMinus առաքման մեքենա և պատվերների արկղեր"
        width={742}
        height={764}
        decoding="async"
        fetchPriority="high"
        className="block h-auto w-full object-contain"
      />
    </div>
  )
})

export const DeliveryPromoVisual = memo(function DeliveryPromoVisual() {
  const { siteImages } = useStoreConfig()
  return (
    <div className="relative ml-auto w-full max-w-[490px] select-none">
      <img
        src={siteImages.deliveryPromo}
        alt="PlusMinus օնլայն պատվեր հեռախոսով և առաքման արկղեր"
        width={688}
        height={448}
        loading="lazy"
        decoding="async"
        className="block h-auto w-full object-cover"
      />
    </div>
  )
})
