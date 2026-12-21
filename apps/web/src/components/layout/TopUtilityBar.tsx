import { useEffect, useRef, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { ChevronDown, Loader2, LocateFixed, MapPin, Phone } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useDeliveryDistrict, useShopActions } from '~/hooks/useShopStore'
import {
  detectDeviceLocation,
  initDeviceLocation,
  useDeviceLocation,
} from '~/store/deviceLocationStore'
import { formatDram } from '~/utils/format'

export function TopUtilityBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isAbout = pathname === '/about'
  const isDelivery = pathname === '/delivery'
  const { contact } = useStoreConfig()
  const storedDistrict = useDeliveryDistrict()
  const { setDeliveryDistrict } = useShopActions()
  const deviceLoc = useDeviceLocation()
  const [open, setOpen] = useState(false)
  const pickerRef = useRef<HTMLDivElement>(null)

  const districts = contact?.deliveryDistricts ?? []

  useEffect(() => {
    initDeviceLocation()
  }, [])

  useEffect(() => {
    if (!deviceLoc.shortLabel) return
    const needle = deviceLoc.shortLabel.toLowerCase()
    const matched = districts.find(
      (d) => d.toLowerCase().includes(needle) || needle.includes(d.replace(/^Ք․\s*/i, '').toLowerCase()),
    )
    const nextValue = matched || deviceLoc.shortLabel
    if (nextValue && nextValue !== storedDistrict) {
      setDeliveryDistrict(nextValue)
    }
  }, [deviceLoc.shortLabel, districts, setDeliveryDistrict, storedDistrict])

  const displayLabel = deviceLoc.shortLabel
    ? deviceLoc.shortLabel
    : deviceLoc.status === 'locating'
      ? 'Որոշվում է...'
      : deviceLoc.status === 'denied' || deviceLoc.status === 'error'
        ? 'Հասցեն անջատված է'
        : 'Որոշել տեղանքը'

  const isLocationOff =
    !deviceLoc.shortLabel && (deviceLoc.status === 'denied' || deviceLoc.status === 'error')

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const phone = contact?.phone || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined

  return (
    <div className="hidden border-b border-white/15 bg-black/[0.05] text-xs text-white/90 md:block">
      <div className="container-pm flex h-[34px] items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div ref={pickerRef} className="relative">
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-expanded={open}
              aria-label={`Առաքման հասցեն՝ ${displayLabel}`}
              className="inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 font-semibold text-white transition-colors hover:bg-white/15"
            >
              {deviceLoc.status === 'locating' ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin text-white" />
              ) : (
                <MapPin
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 ${isLocationOff ? 'text-amber-200' : 'text-white'}`}
                />
              )}
              <span className="max-w-[170px] truncate">{displayLabel}</span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3 w-3 shrink-0 text-white/80 transition-transform duration-150 ${
                  open ? 'rotate-180' : ''
                }`}
              />
            </button>

            {open && (
              <div
                role="dialog"
                aria-label="Սարքի գտնվելու վայրը"
                className="admin-popover-enter absolute left-0 top-full z-50 mt-1.5 w-[260px] overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white p-2.5 text-[#1A2433] shadow-[0_14px_32px_-8px_rgba(16,24,20,0.28)]"
              >
                <button
                  type="button"
                  disabled={deviceLoc.status === 'locating'}
                  onClick={() => void detectDeviceLocation({ userInitiated: true })}
                  className="flex w-full items-center gap-2 rounded-[8px] border border-[#A8EDCC] bg-[#F2FBF6] px-2.5 py-2 text-left text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1] disabled:opacity-60"
                >
                  {deviceLoc.status === 'locating' ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <LocateFixed className="h-4 w-4 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1 leading-snug">
                    {deviceLoc.status === 'locating'
                      ? 'Որոշվում է սարքի վայրը...'
                      : deviceLoc.location?.resolvedAddress
                        ? 'Թարմացնել սարքի վայրը'
                        : 'Որոշել իմ գտնվելու վայրը'}
                  </span>
                </button>

                {deviceLoc.location?.resolvedAddress && (
                  <p className="mt-2 rounded-[6px] bg-[#F8FAF9] px-2.5 py-1.5 text-[11px] leading-snug text-[#45505E]">
                    Ֆիքսված վայրը՝ <strong className="text-[#1A2433]">{deviceLoc.location.resolvedAddress}</strong>
                  </p>
                )}

                {isLocationOff && (
                  <p className="mt-2 rounded-[6px] bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-800">
                    {deviceLoc.error ||
                      'Հասցեն անջատված է։ Սեղմեք վերևի կոճակը կամ թույլատրեք գտնվելու վայրը բրաուզերում։'}
                  </p>
                )}
              </div>
            )}
          </div>

          <span aria-hidden="true" className="h-3 w-px bg-white/25" />

          <Link
            to="/about"
            aria-current={isAbout ? 'page' : undefined}
            className={`transition-colors ${isAbout ? 'font-bold text-white' : 'hover:text-white'}`}
          >
            Մեր մասին
          </Link>
          <Link
            to="/delivery"
            aria-current={isDelivery ? 'page' : undefined}
            className={`transition-colors ${isDelivery ? 'font-bold text-white' : 'hover:text-white'}`}
          >
            Առաքում
          </Link>
        </div>

        <div className="flex items-center gap-4">
          {contact && contact.freeDeliveryThreshold > 0 && (
            <p className="hidden font-semibold text-white lg:block">
              Անվճար առաքում՝ սկսած {formatDram(contact.freeDeliveryThreshold)}-ից
            </p>
          )}
          {phone && (
            <a
              href={telHref}
              className="group inline-flex items-center gap-1.5 font-semibold text-white transition-colors hover:text-white/90"
            >
              <span className="sr-only">Զանգահարել — </span>
              <Phone aria-hidden="true" className="h-3.5 w-3.5 text-white" />
              <span className="group-hover:underline">{phone}</span>
            </a>
          )}
          <span className="text-xs font-medium text-white/85">AMD (֏)</span>
        </div>
      </div>
    </div>
  )
}
