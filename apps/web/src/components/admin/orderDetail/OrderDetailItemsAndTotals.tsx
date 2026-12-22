import type { AdminOrder } from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { OrderItemThumbnail } from '../orderItems/OrderItemThumbnail'

export function OrderDetailItemsAndTotals({ order }: { order: AdminOrder }) {
  return (
    <>
      <div className="overflow-hidden rounded-lg border border-[#E5E7EB]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
            <tr>
              <th className="px-3.5 py-2.5 font-semibold">Ապրանք</th>
              <th className="px-3.5 py-2.5 font-semibold">Փաթեթ</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Գին</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Քանակ</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Գումար</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {(order.items ?? []).map((item) => (
              <tr key={item.id}>
                <td className="px-3.5 py-2.5 font-medium text-[#1A2433]">
                  <div className="flex items-center gap-2.5">
                    <OrderItemThumbnail
                      item={item}
                      sizeClass="h-11 w-11"
                      iconClass="h-4 w-4"
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1A2433]">{item.productName}</p>
                      {item.productSku && (
                        <p className="text-[11px] text-[#9CA3AF]">{item.productSku}</p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-3.5 py-2.5 text-[#6B7280]">{item.selectedPack}</td>
                <td className="px-3.5 py-2.5 text-right text-[#4B5563]">
                  {formatDram(item.unitPrice)}
                </td>
                <td className="px-3.5 py-2.5 text-right font-semibold text-[#1A2433]">
                  {item.quantity}
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold text-[#1A2433]">
                  {formatDram(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 text-xs">
        <div className="flex justify-between text-[#4B5563]">
          <span>Ապրանքների արժեք՝</span>
          <span className="font-semibold">{formatDram(order.subtotal)}</span>
        </div>
        {order.discountAmount > 0 && (
          <div className="flex justify-between text-[#0E9F5A]">
            <span>Զեղչ՝</span>
            <span className="font-semibold">-{formatDram(order.discountAmount)}</span>
          </div>
        )}
        <div className="flex justify-between text-[#4B5563]">
          <span>Առաքում՝</span>
          <span className="font-semibold">
            {order.deliveryFee > 0 ? formatDram(order.deliveryFee) : 'Անվճար'}
          </span>
        </div>
        <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-sm font-extrabold text-[#1A2433]">
          <span>Ընդամենը՝</span>
          <span className="text-[#0E9F5A]">{formatDram(order.total)}</span>
        </div>
      </div>
    </>
  )
}
