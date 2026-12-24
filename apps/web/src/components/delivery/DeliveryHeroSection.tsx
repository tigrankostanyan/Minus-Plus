import type { FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, MapPin } from 'lucide-react'
import { DeliveryVanScene } from '~/components/info/DeliveryIllustrations'
import type { DeliveryFeatureItem } from './deliveryContent'

interface DeliveryHeroSectionProps {
  defaultDistrict: string
  deliveryDuration: string
  formattedFee: string
  formattedThreshold: string
  phone: string
  telHref: string | undefined
  zoneQuery: string
  checkedQuery: string | null
  matchedZone: string | null
  trustFeatures: DeliveryFeatureItem[]
  onZoneQueryChange: (value: string) => void
  onZoneCheck: (e: FormEvent) => void
}

export function DeliveryHeroSection({
  defaultDistrict,
  deliveryDuration,
  formattedFee,
  formattedThreshold,
  phone,
  telHref,
  zoneQuery,
  checkedQuery,
  matchedZone,
  trustFeatures,
  onZoneQueryChange,
  onZoneCheck,
}: DeliveryHeroSectionProps) {
  return (
    <section className="w-full bg-[#F2FBF6]">
      <div className="mx-auto max-w-[1320px] px-4 pt-6 pb-4 sm:px-6 sm:pt-8 sm:pb-5 lg:px-8 lg:pt-8 lg:pb-4">
        <div className="soft-reveal grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-6">
            <span className="inline-block rounded-[6px] bg-[#E0F5EA] px-3.5 py-1.5 text-[11px] font-extrabold tracking-[0.13em] text-[#0E8A4D] uppercase">
              Արագ և հուսալի առաքում
            </span>

            <h1 className="text-[32px] font-extrabold leading-[1.09] tracking-[-0.03em] text-[#18222F] sm:text-[46px] lg:text-[54px]">
              Ձեր գնումները՝
              <br />
              մեր հոգածությամբ
            </h1>

            <p className="max-w-[460px] text-sm leading-[1.68] text-[#4E5D6C] sm:text-[15.5px]">
              Առաքում ենք Ձեր պատվերները ապահով և ճիշտ ժամանակին՝ {defaultDistrict}
              -ում և հարակից համայնքներում։ Պարզ, արագ և հուսալի առաքում Ձեր առօրյա կարիքների
              համար։
            </p>

            <form onSubmit={onZoneCheck} className="max-w-[430px] pt-2">
              <label htmlFor="delivery-zone-check" className="sr-only">
                Ստուգեք Ձեր բնակավայրը
              </label>
              <div className="flex items-center gap-2 rounded-[8px] border border-[#E2F1E8] bg-white py-1.5 pr-1.5 pl-3.5 shadow-[0_14px_34px_-12px_rgba(14,75,45,0.13)] transition-colors focus-within:border-[#10B468]">
                <MapPin className="h-4.5 w-4.5 shrink-0 text-[#2E3B48]" aria-hidden="true" />
                <input
                  id="delivery-zone-check"
                  type="text"
                  value={zoneQuery}
                  onChange={(e) => onZoneQueryChange(e.target.value)}
                  placeholder="Ստուգեք Ձեր բնակավայրը…"
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-[13.5px] text-[#18222F] placeholder:text-[#8A96A3] outline-none sm:text-sm"
                />
                <button
                  type="submit"
                  aria-label="Ստուգել առաքման տարածքը"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#10B468] text-white shadow-[0_6px_14px_-3px_rgba(16,180,104,0.45)] transition-colors hover:bg-[#0E9F5A]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {checkedQuery && (
                <div
                  className={`mt-2.5 flex items-start gap-2 rounded-[8px] border px-3.5 py-2.5 text-xs font-medium shadow-2xs ${
                    matchedZone
                      ? 'border-[#A8EDCC] bg-white text-[#0E8A4D]'
                      : 'border-[#E5E8EC] bg-white text-[#45505E]'
                  }`}
                >
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      matchedZone ? 'text-[#10B468]' : 'text-[#8D9299]'
                    }`}
                  />
                  {matchedZone ? (
                    <span>
                      <strong>{matchedZone}</strong>՝ առաքումը գործում է ({deliveryDuration})։
                      Ստանդարտ՝ {formattedFee}, անվճար առաքում՝ {formattedThreshold}։
                    </span>
                  ) : (
                    <span>
                      «{checkedQuery}» բնակավայրի առաքման պայմանները ճշտվում են անհատապես
                      {phone ? (
                        <>
                          ՝{' '}
                          <a href={telHref} className="font-bold text-[#0E9F5A] hover:underline">
                            {phone}
                          </a>
                        </>
                      ) : (
                        <>
                          ՝{' '}
                          <Link to="/contact" className="font-bold text-[#0E9F5A] hover:underline">
                            կապ մեզ հետ
                          </Link>
                        </>
                      )}
                      ։
                    </span>
                  )}
                </div>
              )}
            </form>
          </div>

          <div className="lg:col-span-6">
            <DeliveryVanScene />
          </div>
        </div>
      </div>

      <div className="border-y border-[#DFEFE6] bg-[#EAF7F0]">
        <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-[#CFE6D9]">
            {trustFeatures.map((item, idx) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className={`flex items-center gap-3.5 ${
                    idx === 0
                      ? 'lg:pr-6'
                      : idx === trustFeatures.length - 1
                        ? 'lg:pl-7'
                        : 'lg:px-7'
                  }`}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-[#D8F1E3] text-[#0E9F5A]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-extrabold text-[#18222F]">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-[1.45] text-[#5B6875]">{item.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
