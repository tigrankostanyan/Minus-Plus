import { ExternalLink, MapPin, Package, Phone, ShoppingBag, User, X } from 'lucide-react'
import { getOrderStatusLabel, getPaymentMethodLabel } from '~/constants/orders'
import type { AdminOrder, AdminOrderItem, OrderStatus, PaymentStatus } from '~/services/adminApi'
import { formatOrderFullAddress } from '~/utils/deliveryZones'
import { formatDram } from '~/utils/format'
import { buildGoogleMapsUrl } from '~/utils/geolocation'
import { getSafeMapsUrl } from '~/utils/safeHtml'
import { ADMIN_LABEL_CLASS, ADMIN_TEXTAREA_CLASS } from '../AdminFormControls'
import { StatusPill, formatAdminDate } from '../AdminUi'
import { OrderDetailSummaryCards } from '../orderDetail/OrderDetailSummaryCards'
import { getOrderStatusTone, getPaymentStatusLabel } from '../orderDetail/orderStatusHelpers'
import { OrderItemThumbnail } from './OrderItemThumbnail'

export function OrderItemsDrawerContent({
  order,
  items,
  totalQty,
  status,
  paymentStatus,
  deliveryTimeframe,
  notes,
  saving,
  error,
  externallyUpdated,
  showTimeframeEditor,
  needsTimeframe,
  onStatusChange,
  onPaymentStatusChange,
  onDeliveryTimeframeChange,
  onNotesChange,
  onReloadLatest,
  onSave,
  onClose,
  onZoomItem,
}: {
  order: AdminOrder
  items: AdminOrderItem[]
  totalQty: number
  status: OrderStatus
  paymentStatus: PaymentStatus
  deliveryTimeframe: string
  notes: string
  saving: boolean
  error: string | null
  externallyUpdated: boolean
  showTimeframeEditor: boolean
  needsTimeframe: boolean
  onStatusChange: (next: OrderStatus) => void
  onPaymentStatusChange: (next: PaymentStatus) => void
  onDeliveryTimeframeChange: (value: string) => void
  onNotesChange: (value: string) => void
  onReloadLatest: () => void
  onSave: () => void
  onClose: () => void
  onZoomItem: (item: AdminOrderItem) => void
}) {
  const hasCoords = order.locationLat != null && order.locationLng != null
  const latNum = hasCoords ? Number(order.locationLat) : null
  const lngNum = hasCoords ? Number(order.locationLng) : null
  const hasValidCoords = latNum != null && lngNum != null && Number.isFinite(latNum) && Number.isFinite(lngNum)
  const mapsUrl = getSafeMapsUrl(
    hasValidCoords ? buildGoogleMapsUrl(latNum, lngNum) : order.locationMapsUrl,
    latNum,
    lngNum,
  )
  const hasDist = order.deliveryDistanceKm !== undefined && order.deliveryDistanceKm !== null
  const estSuffix = order.deliveryDistanceSource === 'estimate' ? ' (մոտավոր)' : ''
  const distLabel = hasDist ? `${Number(order.deliveryDistanceKm)} կմ${estSuffix}` : ''
  const deliveryTitle = hasDist
    ? `Առաքում (${distLabel}${order.deliveryFeePerKm ? ` · ${formatDram(order.deliveryFeePerKm)}/կմ` : ''})՝`
    : 'Առաքում՝'
  const coordsText =
    order.locationLat != null && order.locationLng != null
      ? `(${Number(order.locationLat).toFixed(5)}, ${Number(order.locationLng).toFixed(5)})`
      : null

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold text-[#1A2433]">
              Պատվեր #{order.orderNumber}
            </h2>
            <StatusPill tone={getOrderStatusTone(status)}>
              {getOrderStatusLabel(status)}
            </StatusPill>
          </div>
          <p className="text-[11.5px] text-[#64748B]">
            {formatAdminDate(order.createdAt)} ·{' '}
            {getPaymentMethodLabel(order.paymentMethod)} (
            {getPaymentStatusLabel(paymentStatus)})
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Փակել"
          className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#1A2433] disabled:opacity-50"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#F1F5F9] bg-[#F8FAFC] px-5 py-2.5 text-xs text-[#475569]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A2433]">
          <User className="h-3.5 w-3.5 text-[#10B468]" />
          {order.customerName}
        </span>
        <a
          href={`tel:${order.phone.replace(/[^\d+]/g, '')}`}
          className="inline-flex items-center gap-1 font-semibold text-[#0E9F5A] hover:underline"
        >
          <Phone className="h-3.5 w-3.5 text-[#10B468]" />
          {order.phone}
        </a>
        <span className="inline-flex min-w-0 items-center gap-1 text-[11.5px] text-[#64748B]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#10B468]" />
          <span className="truncate">{formatOrderFullAddress(order.deliveryDistrict, order.address)}</span>
        </span>
        {mapsUrl && (
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md bg-[#E6FCF1] px-2 py-0.5 text-[11px] font-semibold text-[#0E9F5A] hover:bg-[#D1FAE5]">
            <span>{distLabel ? `Google Maps · ${distLabel}` : 'Google Maps'}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        {coordsText && <span className="text-[11px] tabular-nums text-[#64748B]">{coordsText}</span>}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {externallyUpdated && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
            <span>
              Այս պատվերը թարմացվել է սերվերում այլ ադմինի կողմից։ Ձեր մուտքագրած տվյալները
              պահպանված են։
            </span>
            <button
              type="button"
              onClick={onReloadLatest}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
            >
              Բեռնել թարմը
            </button>
          </div>
        )}

        <OrderDetailSummaryCards
          activeOrder={order}
          status={status}
          paymentStatus={paymentStatus}
          deliveryTimeframe={deliveryTimeframe}
          showTimeframeEditor={showTimeframeEditor}
          needsTimeframe={needsTimeframe}
          onStatusChange={onStatusChange}
          onPaymentStatusChange={onPaymentStatusChange}
          onDeliveryTimeframeChange={onDeliveryTimeframeChange}
        />

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1A2433]">
              <ShoppingBag className="h-4 w-4 text-[#10B468]" />
              <span>Ապրանքների ցանկ</span>
            </div>
            <span className="rounded-lg bg-[#E6FCF1] px-2.5 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
              {items.length} տեսակ · {totalQty} հատ
            </span>
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] py-10 text-center">
              <Package className="h-8 w-8 text-[#CBD5E1]" />
              <p className="mt-2 text-xs font-semibold text-[#64748B]">
                Այս պատվերում ապրանքներ չեն գտնվել
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3.5 rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-colors hover:border-[#A8EDCC]"
                >
                  <OrderItemThumbnail
                    item={item}
                    sizeClass="h-20 w-20"
                    iconClass="h-7 w-7"
                    roundedClass="rounded-lg"
                    onClick={() => onZoomItem(item)}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] leading-snug font-bold text-[#1A2433]">
                        <span className="mr-1.5 text-[11px] font-semibold text-[#94A3B8]">
                          {idx + 1}.
                        </span>
                        {item.productName}
                      </p>
                      <span className="shrink-0 rounded-lg bg-[#E6FCF1] px-2 py-0.5 text-xs font-extrabold text-[#0E9F5A]">
                        ×{item.quantity}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                      {item.variantLabel && (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-0.5 font-semibold text-[#1A2433]">
                          {item.variantColor && (
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-[3px] border border-black/15"
                              style={{ backgroundColor: item.variantColor }}
                            />
                          )}
                          <span>{item.variantLabel}</span>
                        </span>
                      )}
                      {item.selectedPack && (
                        <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-semibold text-[#334155]">
                          {item.selectedPack}
                        </span>
                      )}
                      {item.productSku && (
                        <span className="font-mono text-[10.5px] text-[#94A3B8]">
                          SKU: {item.productSku}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-[#F8FAFC] pt-2">
                      <span className="text-[11px] text-[#64748B]">
                        {formatDram(item.unitPrice)} × {item.quantity}
                      </span>
                      <span className="text-sm font-extrabold text-[#1A2433]">
                        {formatDram(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="order-admin-notes" className={ADMIN_LABEL_CLASS}>Նշում պատվերի վերաբերյալ</label>
          <textarea id="order-admin-notes" name="orderNotes" rows={2}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Առաքչի կամ ադմինի նշում…"
            className={ADMIN_TEXTAREA_CLASS}
          />
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </div>

      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
        <div className="mb-3 space-y-1 text-xs">
          <div className="flex justify-between text-[#64748B]">
            <span>Ապրանքներ՝</span>
            <span className="font-semibold text-[#334155]">{formatDram(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-[#0E9F5A]">
              <span>Զեղչ՝</span>
              <span className="font-semibold">-{formatDram(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#64748B]">
            <span>{deliveryTitle}</span>
            <span className="font-semibold text-[#334155]">
              {order.deliveryFee > 0 ? formatDram(order.deliveryFee) : 'Անվճար'}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-extrabold text-[#1A2433]">
            <span>Ընդամենը՝</span>
            <span className="text-[#0E9F5A]">{formatDram(order.total)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onSave} disabled={saving} className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#10B468] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0E9F5A] disabled:opacity-60">
            {saving ? 'Պահպանվում է…' : order.status === 'PENDING_APPROVAL' && status === 'CONFIRMED' ? 'Հաստատել' : 'Պահպանել կարգավիճակը'}
          </button>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F1F5F9] disabled:opacity-60">
            Փակել
          </button>
        </div>
      </div>
    </>
  )
}
