import { useEffect, useRef, useState } from 'react'
import { Check, CheckCircle2, Download, ExternalLink, Loader2, MapPin } from 'lucide-react'
import { getPaymentMethodLabel } from '~/constants/orders'
import type { OrderRecord, StoreContact } from '~/types/shop'
import { formatOrderFullAddress } from '~/utils/deliveryZones'
import { formatDram } from '~/utils/format'
import { buildGoogleMapsUrl } from '~/utils/geolocation'
import { downloadReceiptPng } from '~/utils/receiptCanvas'
import { buildReceiptDataFromOrder } from '~/utils/receiptData'
import { getSafeMapsUrl } from '~/utils/safeHtml'

interface CheckoutDoneStepProps {
  order: OrderRecord
  contact?: StoreContact | null
  onClose: () => void
}

export function CheckoutDoneStep({ order, contact, onClose }: CheckoutDoneStepProps) {
  const [downloaded, setDownloaded] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleDownloadReceipt = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      await downloadReceiptPng(buildReceiptDataFromOrder(order, contact))
      setDownloaded(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setDownloaded(false), 2200)
    } finally {
      setDownloading(false)
    }
  }
  const hasCoords =
    Boolean(order.location) &&
    Number.isFinite(order.location?.lat) &&
    Number.isFinite(order.location?.lng)
  const safeMapUrl = order.location
    ? getSafeMapsUrl(
        hasCoords ? buildGoogleMapsUrl(order.location.lat, order.location.lng) : order.location.mapsUrl,
        order.location.lat,
        order.location.lng,
      )
    : null

  return (
    <div className="space-y-3 py-1 text-center">
      <CheckCircle2 className="mx-auto h-11 w-11 text-[#0E9F5A]" />
      <div>
        <p className="text-xs font-bold tracking-wide text-[#47525A] uppercase">
          Պատվերի համար
        </p>
        <p className="mt-1 inline-block rounded-[8px] bg-[#DEF9EC] px-3.5 py-1 text-lg font-extrabold text-[#0E9F5A]">
          #{order.id}
        </p>
      </div>

      <p className="text-xs leading-relaxed text-[#47525A]">
        Շնորհակալություն պատվերի համար։ Ձեր պատվերը հաջողությամբ գրանցվել է, մեր աշխատակիցը շուտով կապ կհաստատի Ձեզ հետ։
      </p>

      <div className="space-y-1.5 rounded-[10px] border border-[#ECECEC] bg-[#F8FAF9] px-3.5 py-3 text-left text-xs text-[#4B5862]">
        <div className="flex justify-between gap-2">
          <span className="font-semibold text-[#253D4E]">Առաքման հասցե՝</span>
          <span className="text-right">
            {formatOrderFullAddress(order.deliveryDistrict, order.address)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="font-semibold text-[#253D4E]">Վճարման եղանակ՝</span>
          <span>{getPaymentMethodLabel(order.payment)}</span>
        </div>
        {order.deliveryDistanceKm !== undefined && order.deliveryDistanceKm !== null && (
          <div className="flex justify-between gap-2">
            <span className="font-semibold text-[#253D4E]">Առաքում՝</span>
            <span>
              {order.deliveryDistanceKm} կմ
              {order.deliveryDistanceSource === 'estimate' ? ' (մոտավոր)' : ''}
              {order.deliveryFeePerKm ? ` · ${formatDram(order.deliveryFeePerKm)}/կմ` : ''} ·{' '}
              {(order.deliveryFee ?? 0) > 0 ? formatDram(order.deliveryFee) : 'Անվճար'}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#E6ECE9] pt-2">
          <span className="font-bold text-[#253D4E]">Ընդամենը՝</span>
          <strong className="text-sm text-[#0E9F5A]">{formatDram(order.total)}</strong>
        </div>
      </div>

      {order.location && (
        <div className="rounded-[10px] border border-[#BCE3C9] bg-[#F3FBF7] p-3 text-center">
          <p className="text-xs font-bold text-[#0E9F5A]">
            Ճշգրիտ GPS կոորդինատները կցված են պատվերին
          </p>
          {hasCoords && (
            <p className="mt-0.5 text-[11px] font-medium tabular-nums text-[#47525A]">
              {order.location.lat.toFixed(5)}, {order.location.lng.toFixed(5)}
            </p>
          )}
          {safeMapUrl && (
            <a
              href={safeMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-[8px] border border-[#BCE3C9] bg-white px-3 py-1.5 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC]"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>Դիտել առաքման կետը Google Maps-ում</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          )}
        </div>
      )}

      <div className="space-y-2 pt-1">
        {order.items && order.items.length > 0 && (
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownloadReceipt()}
            className="flex w-full items-center justify-center gap-2 rounded-[8px] border border-[#BCE3C9] bg-[#F3FBF7] px-3 py-2.5 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC] disabled:opacity-60"
          >
            {downloaded ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>Չեկը ներբեռնվեց</span>
              </>
            ) : downloading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                <span>Պատրաստվում է…</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Ներբեռնել չեկը</span>
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="btn-primary w-full rounded-[8px] py-3 text-sm"
        >
          Շարունակել գնումները
        </button>
      </div>
    </div>
  )
}
