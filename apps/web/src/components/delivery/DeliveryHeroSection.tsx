import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, MapPin, Navigation } from 'lucide-react'
import { DeliveryVanScene } from '~/components/info/DeliveryIllustrations'
import {
  fetchServerDeliveryQuote,
  searchAddresses,
  type AddressSearchResult,
  type ServerDeliveryQuote,
} from '~/utils/deliveryDistance'
import { formatDram } from '~/utils/format'
import type { DeliveryFeatureItem } from './deliveryContent'

interface DeliveryHeroSectionProps {
  defaultDistrict: string
  formattedPerKm: string
  maxDistanceKm: number
  phone: string
  telHref: string | undefined
  trustFeatures: DeliveryFeatureItem[]
}

export function DeliveryHeroSection({
  defaultDistrict,
  formattedPerKm,
  maxDistanceKm,
  phone,
  telHref,
  trustFeatures,
}: DeliveryHeroSectionProps) {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<AddressSearchResult[]>([])
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [quoting, setQuoting] = useState(false)
  const [quote, setQuote] = useState<{ label: string; data: ServerDeliveryQuote } | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)

  const wrapperRef = useRef<HTMLDivElement>(null)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchAbortRef = useRef<AbortController | null>(null)
  const quoteAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
      searchAbortRef.current?.abort()
      quoteAbortRef.current?.abort()
    }
  }, [])

  const runQuoteForItem = (item: AddressSearchResult) => {
    setDropdownOpen(false)
    setSuggestions([])
    setQuery(item.label)
    setQuote(null)
    setQuoteError(null)
    setQuoting(true)
    quoteAbortRef.current?.abort()
    const controller = new AbortController()
    quoteAbortRef.current = controller

    void fetchServerDeliveryQuote({
      lat: item.lat,
      lng: item.lng,
      subtotal: 1,
      signal: controller.signal,
    }).then((res) => {
      if (controller.signal.aborted) return
      setQuoting(false)
      if (res.ok) {
        setQuote({ label: item.label, data: res.quote })
      } else if (res.error) {
        setQuoteError(res.error)
      }
    })
  }

  const handleQueryChange = (value: string) => {
    setQuery(value)
    setQuote(null)
    setQuoteError(null)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchAbortRef.current?.abort()
    quoteAbortRef.current?.abort()
    setQuoting(false)

    if (value.trim().length < 3) {
      setSuggestions([])
      setSearching(false)
      setDropdownOpen(false)
      return
    }
    setDropdownOpen(true)
    setSearching(true)
    searchTimerRef.current = setTimeout(() => {
      const controller = new AbortController()
      searchAbortRef.current = controller
      void searchAddresses(value, controller.signal).then((items) => {
        if (controller.signal.aborted) return
        setSuggestions(items)
        setSearching(false)
      })
    }, 320)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!query.trim()) {
      document.getElementById('delivery-faq')?.scrollIntoView({ behavior: 'smooth' })
      return
    }
    if (suggestions.length > 0) {
      runQuoteForItem(suggestions[0]!)
      return
    }
    searchAbortRef.current?.abort()
    const controller = new AbortController()
    searchAbortRef.current = controller
    setSearching(true)
    void searchAddresses(query, controller.signal).then((items) => {
      if (controller.signal.aborted) return
      setSearching(false)
      if (items.length > 0) {
        runQuoteForItem(items[0]!)
      } else {
        setQuoteError('Հասցեն չի գտնվել։ Փորձեք ավելի հստակ գրել քաղաքի կամ փողոցի անունը։')
      }
    })
  }

  return (
    <section className="w-full bg-[#F2FBF6]">
      <div className="mx-auto max-w-[1320px] px-4 pt-6 pb-4 sm:px-6 sm:pt-8 sm:pb-5 lg:px-8 lg:pt-8 lg:pb-4">
        <div className="soft-reveal grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-6">
            <span className="inline-block rounded-[6px] bg-[#E0F5EA] px-3.5 py-1.5 text-[11px] font-extrabold tracking-[0.13em] text-[#0E8A4D] uppercase">
              Առաքում ըստ կիլոմետրի · {formattedPerKm}/կմ
            </span>

            <h1 className="text-[32px] font-extrabold leading-[1.09] tracking-[-0.03em] text-[#18222F] sm:text-[46px] lg:text-[54px]">
              Ձեր գնումները՝
              <br />
              մեր հոգածությամբ
            </h1>

            <p className="max-w-[470px] text-sm leading-[1.68] text-[#4E5D6C] sm:text-[15.5px]">
              Առաքում ենք {defaultDistrict}-ից մինչև <strong>{maxDistanceKm} կմ</strong>{' '}
              հեռավորությամբ՝ թափանցիկ <strong>{formattedPerKm}/կմ</strong> սակագնով։
              Գինն ավտոմատ հաշվարկվում է ըստ քարտեզի ճանապարհային երթուղու։
            </p>

            <div ref={wrapperRef} className="relative max-w-[440px] pt-2">
              <form onSubmit={handleSubmit}>
                <label htmlFor="delivery-zone-check" className="sr-only">
                  Հաշվել առաքման արժեքը
                </label>
                <div className="flex items-center gap-2 rounded-[8px] border border-[#E2F1E8] bg-white py-1.5 pr-1.5 pl-3.5 shadow-[0_14px_34px_-12px_rgba(14,75,45,0.13)] transition-colors focus-within:border-[#10B468]">
                  <MapPin className="h-4.5 w-4.5 shrink-0 text-[#2E3B48]" aria-hidden="true" />
                  <input
                    id="delivery-zone-check"
                    type="text"
                    autoComplete="off"
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    onFocus={() => suggestions.length > 0 && setDropdownOpen(true)}
                    placeholder="Գրեք քաղաքը կամ հասցեն՝ արժեքը հաշվելու համար…"
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-[13.5px] text-[#18222F] placeholder:text-[#8A96A3] outline-none sm:text-sm"
                  />
                  <button
                    type="submit"
                    aria-label="Հաշվել առաքման արժեքը"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#10B468] text-white shadow-[0_6px_14px_-3px_rgba(16,180,104,0.45)] transition-colors hover:bg-[#0E9F5A]"
                  >
                    {searching || quoting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowRight className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </form>

              {dropdownOpen && suggestions.length > 0 && (
                <div className="absolute inset-x-0 z-30 mt-1 overflow-hidden rounded-[8px] border border-[#DCE6E1] bg-white shadow-lg">
                  {suggestions.map((item, idx) => (
                    <button
                      key={`${item.lat}-${item.lng}-${idx}`}
                      type="button"
                      onClick={() => runQuoteForItem(item)}
                      className="flex w-full items-start gap-2 border-b border-[#F1F5F9] px-3 py-2 text-left text-xs transition-colors last:border-b-0 hover:bg-[#F3FBF7]"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B468]" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#1E293B]">{item.label}</div>
                        {item.subtitle && (
                          <div className="truncate text-[10.5px] text-[#64748B]">{item.subtitle}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {quoting && (
                <div role="status" className="mt-2.5 flex items-center gap-2 rounded-[8px] border border-[#BCE3C9] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0E9F5A]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Հաշվում ենք երթուղին…</span>
                </div>
              )}

              {quote && !quoting && (
                <div className="mt-2.5 space-y-1.5 rounded-[8px] border border-[#A8EDCC] bg-white px-3.5 py-2.5 text-xs text-[#18222F] shadow-2xs">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B468]" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#0E8A4D]">{quote.label}</p>
                      <p className="mt-0.5 inline-flex flex-wrap items-center gap-1.5 text-[#45505E]">
                        <Navigation className="h-3.5 w-3.5 text-[#0E9F5A]" />
                        <span>
                          <strong>{quote.data.distanceKm} կմ</strong>
                          {quote.data.source === 'estimate' ? ' (մոտավոր)' : ''} ×{' '}
                          {formatDram(quote.data.feePerKm)}/կմ ={' '}
                          <strong className="text-[#0E9F5A]">{formatDram(quote.data.rawDeliveryFee)}</strong>
                        </span>
                      </p>
                    </div>
                  </div>
                  {quote.data.source === 'estimate' && (
                    <p className="flex items-center gap-1 text-[10.5px] font-medium text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Մոտավոր հաշվարկ՝ երթուղու ծառայությունն այս պահին անհասանելի է։</span>
                    </p>
                  )}
                </div>
              )}

              {quoteError && !quoting && (
                <div role="alert" className="mt-2.5 rounded-[8px] border border-[#E5E8EC] bg-white px-3.5 py-2.5 text-xs font-medium text-[#45505E] shadow-2xs">
                  {quoteError}{' '}
                  {phone ? (
                    <a href={telHref} className="font-bold text-[#0E9F5A] hover:underline">
                      {phone}
                    </a>
                  ) : (
                    <Link to="/contact" className="font-bold text-[#0E9F5A] hover:underline">
                      Կապ մեզ հետ
                    </Link>
                  )}
                </div>
              )}
            </div>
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
                    idx === 0 ? 'lg:pr-6' : idx === trustFeatures.length - 1 ? 'lg:pl-7' : 'lg:px-7'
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
