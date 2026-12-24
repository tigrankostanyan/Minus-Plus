import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { DeliveryPromoVisual } from '~/components/info/DeliveryIllustrations'
import type { DeliveryFeatureItem, DeliveryServiceCard } from './deliveryContent'

interface DeliveryBodySectionsProps {
  freeThreshold: number
  freeMaxKm: number | null
  formattedThreshold: string
  formattedPerKm: string
  maxDistanceKm: number
  serviceCards: DeliveryServiceCard[]
  whyChooseItems: DeliveryFeatureItem[]
}

export function DeliveryBodySections({
  freeThreshold,
  freeMaxKm,
  formattedThreshold,
  formattedPerKm,
  maxDistanceKm,
  serviceCards,
  whyChooseItems,
}: DeliveryBodySectionsProps) {
  return (
    <>
      <RevealOnScroll as="section">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span
              aria-hidden="true"
              className="mb-3 block h-[2.5px] w-8 rounded-[6px] bg-[#10B468]"
            />
            <h2 className="text-[26px] font-extrabold tracking-[-0.025em] text-[#18222F] sm:text-[32px]">
              Մեր ծառայությունները
            </h2>
            <p className="mt-2 max-w-md text-[13.5px] leading-[1.6] text-[#5B6875] sm:text-sm">
              Առաջարկում ենք առաքման և սպասարկման հարմար տարբերակներ՝ հարմարեցված Ձեր կարիքներին։
            </p>
          </div>

          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-[13px] font-bold text-[#18222F] transition-colors hover:text-[#0E9F5A]"
          >
            <span>Ամբողջ տեսականին</span>
            <ArrowRight className="h-4 w-4 text-[#10B468]" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {serviceCards.map((card) => {
            const Icon = card.icon
            return (
              <div
                key={card.title}
                className="group flex flex-col justify-between rounded-[10px] bg-[#F3FAF6] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EAF7F0] hover:shadow-[0_14px_30px_-16px_rgba(16,120,72,0.18)] sm:p-7"
              >
                <div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#DEF7E9] text-[#0E9F5A] transition-colors group-hover:bg-[#10B468] group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </span>

                  <h3 className="mt-6 text-[16.5px] font-extrabold tracking-[-0.01em] text-[#18222F]">
                    {card.title}
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-[1.62] text-[#5B6875]">{card.desc}</p>
                </div>

                <div className="mt-6 pt-1">
                  {card.to ? (
                    <Link
                      to={card.to}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#18222F] transition-colors group-hover:text-[#0E9F5A]"
                    >
                      <span>{card.linkLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#10B468] transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  ) : (
                    <a
                      href={card.href}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#18222F] transition-colors group-hover:text-[#0E9F5A]"
                    >
                      <span>{card.linkLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#10B468] transition-transform group-hover:translate-x-0.5" />
                    </a>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </RevealOnScroll>

      <RevealOnScroll
        as="section"
        className="mt-14 overflow-hidden rounded-[10px] bg-[#D6F5E5] sm:mt-16"
      >
        <div className="grid grid-cols-1 items-center lg:grid-cols-12">
          <div className="px-6 pt-8 pb-4 sm:px-10 sm:pt-10 sm:pb-6 lg:col-span-6 lg:py-11 lg:pr-4 lg:pl-12">
            <p className="text-[11.5px] font-bold tracking-[0.14em] text-[#18222F]/75 uppercase">
              Հատուկ առաջարկ
            </p>

            <h2 className="mt-2.5 text-[26px] font-extrabold leading-[1.13] tracking-[-0.025em] text-[#18222F] sm:text-[34px] lg:text-[38px]">
              {freeThreshold > 0 ? (
                <>
                  Անվճար առաքում՝
                  <br />
                  {formattedThreshold}
                  {freeMaxKm ? ` (մինչև ${freeMaxKm} կմ)` : ''}
                </>
              ) : (
                <>
                  Թափանցիկ առաքում՝
                  <br />
                  {formattedPerKm}/կմ · մինչև {maxDistanceKm} կմ
                </>
              )}
            </h2>

            <p className="mt-3.5 max-w-md text-[13.5px] leading-[1.65] text-[#3B5246] sm:text-[14.5px]">
              Պատվիրեք այսօր և ստացեք Ձեր գնումների արագ ու խնամքով առաքում անմիջապես Ձեր դռան
              մոտ։
            </p>

            <div className="mt-6">
              <Link to="/shop" className="btn-primary px-6 py-3 text-sm">
                <span>Սկսել գնումները</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          </div>

          <div className="flex items-end justify-end lg:col-span-6">
            <DeliveryPromoVisual />
          </div>
        </div>
      </RevealOnScroll>

      <RevealOnScroll as="section" className="mt-14 sm:mt-16">
        <span
          aria-hidden="true"
          className="mb-3 block h-[2.5px] w-8 rounded-[6px] bg-[#10B468]"
        />
        <h2 className="text-[26px] font-extrabold tracking-[-0.025em] text-[#18222F] sm:text-[32px]">
          Ինչո՞ւ ընտրել PlusMinus-ը
        </h2>

        <div className="mt-8 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {whyChooseItems.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title}>
                <span className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#E6FCF1] text-[#0E9F5A]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-[15.5px] font-extrabold text-[#18222F]">{item.title}</h3>
                <p className="mt-1.5 text-[13px] leading-[1.6] text-[#5B6875]">{item.desc}</p>
              </div>
            )
          })}
        </div>
      </RevealOnScroll>
    </>
  )
}
