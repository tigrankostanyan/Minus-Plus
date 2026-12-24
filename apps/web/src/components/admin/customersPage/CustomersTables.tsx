import { ChevronLeft, ChevronRight, Mail, Phone } from 'lucide-react'
import { StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import { getOrderStatusTone } from '~/components/admin/OrderDetailModal'
import { getOrderStatusLabel } from '~/constants/orders'
import type { CustomerSummary, SubscriberItem } from '~/services/adminApi'
import { stripRedundantDistrictPrefix } from '~/utils/deliveryZones'
import { formatDram } from '~/utils/format'

interface TablePaginationBarProps {
  page: number
  totalPages: number
  summaryText: string
  onPrev: () => void
  onNext: () => void
}

function TablePaginationBar({
  page,
  totalPages,
  summaryText,
  onPrev,
  onNext,
}: TablePaginationBarProps) {
  if (totalPages <= 1) return null

  return (
    <div className="flex items-center justify-between border-t border-[#F1F5F9] px-5 py-3 text-xs text-[#64748B]">
      <span>{summaryText}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={onPrev}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] disabled:opacity-40"
          aria-label="Նախորդ էջ"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={onNext}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] disabled:opacity-40"
          aria-label="Հաջորդ էջ"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

interface BuyersTableProps {
  customers: CustomerSummary[]
  customersTotal: number
  page: number
  totalPages: number
  onPageChange: (updater: (page: number) => number) => void
}

export function BuyersTable({
  customers,
  customersTotal,
  page,
  totalPages,
  onPageChange,
}: BuyersTableProps) {
  if (customers.length === 0) {
    return <div className="p-12 text-center text-xs text-[#64748B]">Գնորդներ դեռ չկան</div>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[740px] text-left text-xs">
        <thead className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[#64748B]">
          <tr>
            <th className="px-5 py-3 font-semibold">Հաճախորդ</th>
            <th className="px-3 py-3 font-semibold">Հեռախոս</th>
            <th className="px-3 py-3 font-semibold">Տարածք և հասցե</th>
            <th className="px-3 py-3 font-semibold">Պատվերներ</th>
            <th className="px-3 py-3 font-semibold">Ընդհանուր ծախս</th>
            <th className="px-3 py-3 font-semibold">Վերջին պատվեր</th>
            <th className="px-5 py-3 font-semibold">Կարգավիճակ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F3F4F6]">
          {customers.map((c) => (
            <tr key={c.phone} className="hover:bg-[#FAFAFB]">
              <td className="px-5 py-3.5 font-semibold text-[#1A2433]">{c.customerName}</td>
              <td className="px-3 py-3.5">
                <a
                  href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex items-center gap-1 font-medium text-[#0E9F5A] hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  <span>{c.phone}</span>
                </a>
              </td>
              <td className="px-3 py-3.5 text-[#4B5563]">
                {(() => {
                  const streetAddress = c.deliveryDistrict
                    ? stripRedundantDistrictPrefix(c.address, c.deliveryDistrict)
                    : c.address
                  return (
                    <>
                      <p className="font-medium text-[#1A2433]">{c.deliveryDistrict}</p>
                      {streetAddress && (
                        <p className="max-w-[220px] truncate text-[11px] text-[#6B7280]">
                          {streetAddress}
                        </p>
                      )}
                    </>
                  )
                })()}
              </td>
              <td className="px-3 py-3.5 font-bold text-[#1A2433]">{c.ordersCount}</td>
              <td className="px-3 py-3.5 font-extrabold text-[#1A2433] whitespace-nowrap">
                {formatDram(c.totalSpent)}
              </td>
              <td className="px-3 py-3.5 text-[#6B7280]">{formatAdminDate(c.lastOrderAt)}</td>
              <td className="px-5 py-3.5">
                <StatusPill tone={getOrderStatusTone(c.lastStatus)}>
                  {getOrderStatusLabel(c.lastStatus)}
                </StatusPill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <TablePaginationBar
        page={page}
        totalPages={totalPages}
        summaryText={`Էջ ${page} / ${totalPages} (${customersTotal} գնորդ)`}
        onPrev={() => onPageChange((p) => Math.max(1, p - 1))}
        onNext={() => onPageChange((p) => Math.min(totalPages, p + 1))}
      />
    </div>
  )
}

interface SubscribersTableProps {
  subscribers: SubscriberItem[]
  subscribersTotal: number
  page: number
  totalPages: number
  onPageChange: (updater: (page: number) => number) => void
}

export function SubscribersTable({
  subscribers,
  subscribersTotal,
  page,
  totalPages,
  onPageChange,
}: SubscribersTableProps) {
  if (subscribers.length === 0) {
    return (
      <div className="p-12 text-center text-xs text-[#6B7280]">
        Բաժանորդագրված էլ․ հասցեներ չկան
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[#64748B]">
          <tr>
            <th className="px-5 py-3 font-semibold">Էլ․ հասցե</th>
            <th className="px-3 py-3 font-semibold">Ամսաթիվ</th>
            <th className="px-5 py-3 font-semibold">Կարգավիճակ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F3F4F6]">
          {subscribers.map((s) => (
            <tr key={s.id} className="hover:bg-[#FAFAFB]">
              <td className="px-5 py-3.5">
                <span className="inline-flex items-center gap-2 font-semibold text-[#1A2433]">
                  <Mail className="h-3.5 w-3.5 text-[#10B468]" />
                  {s.email}
                </span>
              </td>
              <td className="px-3 py-3.5 text-[#6B7280]">{formatAdminDate(s.createdAt)}</td>
              <td className="px-5 py-3.5">
                <StatusPill tone={s.isActive ? 'emerald' : 'amber'}>
                  {s.isActive ? 'Ակտիվ' : 'Անջատված'}
                </StatusPill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <TablePaginationBar
        page={page}
        totalPages={totalPages}
        summaryText={`Էջ ${page} / ${totalPages} (${subscribersTotal} բաժանորդ)`}
        onPrev={() => onPageChange((p) => Math.max(1, p - 1))}
        onNext={() => onPageChange((p) => Math.min(totalPages, p + 1))}
      />
    </div>
  )
}
