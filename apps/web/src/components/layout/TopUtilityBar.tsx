import { useEffect } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { Loader2, MapPin, Phone } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useDeliveryDistrict, useShopActions } from '~/hooks/useShopStore'
import {
  detectDeviceLocation,
  initDeviceLocation,
  useDeviceLocation,
} from '~/store/deviceLocationStore'
import { freeDeliveryText } from '~/utils/format'

export function TopUtilityBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isAbout = pathname === '/about'
  const isDelivery = pathname === '/delivery'
  const { contact } = useStoreConfig()
  const storedDistrict = useDeliveryDistrict()
  const { setDeliveryDistrict } = useShopActions()
  const deviceLoc = useDeviceLocation()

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
      : 'Որոշել տեղանքը'

  const isLocationOff =
    !deviceLoc.manualAddress &&
    !deviceLoc.shortLabel &&
    (deviceLoc.status === 'denied' || deviceLoc.status === 'error')

  const phone = contact?.phone || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined

  return (
    <div className="hidden border-b border-white/15 bg-black/[0.05] text-xs text-white/90 md:block">
      <div className="container-pm flex h-[34px] items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {deviceLoc.shortLabel || deviceLoc.status === 'locating' ? (
            <span
              aria-label={`Առաքման հասցեն՝ ${displayLabel}`}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 font-semibold text-white"
            >
              {deviceLoc.status === 'locating' ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin text-white" />
              ) : (
                <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-white" />
              )}
              <span className="max-w-[170px] truncate">{displayLabel}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void detectDeviceLocation({ userInitiated: true })}
              aria-label={displayLabel}
              className="inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 font-semibold text-white transition-colors hover:bg-white/15"
            >
              <MapPin
                aria-hidden="true"
                className={`h-3.5 w-3.5 shrink-0 ${isLocationOff ? 'text-amber-200' : 'text-white'}`}
              />
              <span className="max-w-[170px] truncate">{displayLabel}</span>
            </button>
          )}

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
              {freeDeliveryText(contact.freeDeliveryThreshold)}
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
