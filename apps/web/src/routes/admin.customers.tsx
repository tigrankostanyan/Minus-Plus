import { useCallback, useEffect, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Loader2, Mail, Phone, Search } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import { getOrderStatusTone } from '~/components/admin/OrderDetailModal'
import { getOrderStatusLabel } from '~/constants/orders'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { useToastActions } from '~/context/ToastContext'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import {
  getAdminCustomersPage,
  getSubscribersPage,
  type CustomerSummary,
  type SubscriberItem,
} from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { SEARCH_MAX_LENGTH, normalizeSearchQuery } from '~/utils/searchValidation'

export const Route = createFileRoute('/admin/customers')({
  component: AdminCustomersPage,
})

const PAGE_SIZE = 25

function AdminCustomersPage() {
  const { showToast } = useToastActions()
  const [tab, setTab] = useState<'buyers' | 'subscribers'>('buyers')
  const [customers, setCustomers] = useState<CustomerSummary[]>([])
  const [customersTotal, setCustomersTotal] = useState(0)
  const [subscribers, setSubscribers] = useState<SubscriberItem[]>([])
  const [subscribersTotal, setSubscribersTotal] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [buyersPage, setBuyersPage] = useState(1)
  const [subsPage, setSubsPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [subsLoading, setSubsLoading] = useState(false)
  const customersAbortRef = useRef<AbortController | null>(null)
  const subsAbortRef = useRef<AbortController | null>(null)
  const {
    error: searchError,
    sanitizeChange: sanitizeCustomerSearchChange,
    sanitizeBlur: sanitizeCustomerSearchBlur,
  } = useSearchValidation({ mode: 'contact' })

  const loadCustomers = useCallback(async () => {
    customersAbortRef.current?.abort()
    const controller = new AbortController()
    customersAbortRef.current = controller
    setLoading(true)
    try {
      const res = await getAdminCustomersPage({
        q: normalizeSearchQuery(searchQuery, { mode: 'contact' }),
        page: buyersPage,
        limit: PAGE_SIZE,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setCustomers(res.customers)
      setCustomersTotal(res.total)
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return
      showToast(err instanceof Error ? err.message : 'Բեռնման սխալ', 'Սխալ')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [searchQuery, buyersPage, showToast])

  const loadSubscribers = useCallback(async (pageToLoad: number) => {
    subsAbortRef.current?.abort()
    const controller = new AbortController()
    subsAbortRef.current = controller
    setSubsLoading(true)
    try {
      const res = await getSubscribersPage({
        page: pageToLoad,
        limit: PAGE_SIZE,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setSubscribers(res.items)
      setSubscribersTotal(res.total)
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return
      showToast(err instanceof Error ? err.message : 'Բեռնման սխալ', 'Սխալ')
    } finally {
      if (!controller.signal.aborted) setSubsLoading(false)
    }
  }, [showToast])

  // Load initial subscriber count (1 row) cheaply; load full page when tab opens or page changes
  useEffect(() => {
    if (tab === 'subscribers') {
      void loadSubscribers(subsPage)
      return () => subsAbortRef.current?.abort()
    }
    if (subscribersTotal === 0) {
      const controller = new AbortController()
      void getSubscribersPage({ page: 1, limit: 1, signal: controller.signal })
        .then((res) => {
          if (!controller.signal.aborted) setSubscribersTotal(res.total)
        })
        .catch(() => {})
      return () => controller.abort()
    }
  }, [tab, subsPage, loadSubscribers, subscribersTotal])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCustomers()
    }, 180)
    return () => {
      clearTimeout(timer)
      customersAbortRef.current?.abort()
    }
  }, [loadCustomers])

  const buyersTotalPages = Math.max(1, Math.ceil(customersTotal / PAGE_SIZE))
  const safeBuyersPage = Math.min(buyersPage, buyersTotalPages)
  const pagedCustomers = customers

  const subsTotalPages = Math.max(1, Math.ceil(subscribersTotal / PAGE_SIZE))
  const safeSubsPage = Math.min(subsPage, subsTotalPages)
  const pagedSubscribers = subscribers

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են հաճախորդները...">
      <div className="space-y-5">
      <div className="rounded-[22px] border border-[#EEF2F6] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 pt-4">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setTab('buyers')}
              className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
                tab === 'buyers'
                  ? 'border-[#10B981] font-bold text-[#0F172A]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Գնորդներ ({customersTotal})
            </button>
            <button
              type="button"
              onClick={() => setTab('subscribers')}
              className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
                tab === 'subscribers'
                  ? 'border-[#10B981] font-bold text-[#0F172A]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Բաժանորդներ ({subscribersTotal})
            </button>
          </div>

          {tab === 'buyers' && (
            <div className="relative pb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  maxLength={SEARCH_MAX_LENGTH}
                  aria-label="Փնտրել գնորդներ"
                  aria-invalid={Boolean(searchError)}
                  value={searchQuery}
                  onBlur={() => sanitizeCustomerSearchBlur(searchQuery, setSearchQuery)}
                  onChange={(e) =>
                    sanitizeCustomerSearchChange(e.target.value, (val) => {
                      setSearchQuery(val)
                      setBuyersPage(1)
                    })
                  }
                  placeholder="Անուն, հեռախոս, տարածք..."
                  className={`w-52 rounded-xl border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none focus:bg-white sm:w-64 ${
                    searchError
                      ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                      : 'border-[#E2E8F0] focus:border-[#10B981]'
                  }`}
                />
                <SearchValidationAlert
                  message={searchError}
                  className="right-0 left-auto w-max max-w-xs"
                />
              </div>
            </div>
          )}
        </div>

        {tab === 'buyers' && loading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#10B981]" />
          </div>
        ) : tab === 'subscribers' && subsLoading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#10B981]" />
          </div>
        ) : tab === 'buyers' ? (
          customers.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#64748B]">
              Գնորդներ դեռ չկան
            </div>
          ) : (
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
                  {pagedCustomers.map((c) => (
                    <tr key={c.phone} className="hover:bg-[#FAFAFB]">
                      <td className="px-5 py-3.5 font-semibold text-[#1F2937]">
                        {c.customerName}
                      </td>
                      <td className="px-3 py-3.5">
                        <a
                          href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                          className="inline-flex items-center gap-1 font-medium text-[#249360] hover:underline"
                        >
                          <Phone className="h-3 w-3" />
                          <span>{c.phone}</span>
                        </a>
                      </td>
                      <td className="px-3 py-3.5 text-[#4B5563]">
                        <p className="font-medium text-[#1F2937]">{c.deliveryDistrict}</p>
                        <p className="max-w-[220px] truncate text-[11px] text-[#6B7280]">
                          {c.address}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 font-bold text-[#1F2937]">
                        {c.ordersCount}
                      </td>
                      <td className="px-3 py-3.5 font-extrabold text-[#1F2937] whitespace-nowrap">
                        {formatDram(c.totalSpent)}
                      </td>
                      <td className="px-3 py-3.5 text-[#6B7280]">
                        {formatAdminDate(c.lastOrderAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill tone={getOrderStatusTone(c.lastStatus)}>
                          {getOrderStatusLabel(c.lastStatus)}
                        </StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {buyersTotalPages > 1 && (
                <div className="flex items-center justify-between border-t border-[#F1F5F9] px-5 py-3 text-xs text-[#64748B]">
                  <span>
                    Էջ {safeBuyersPage} / {buyersTotalPages} ({customersTotal} գնորդ)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeBuyersPage <= 1}
                      onClick={() => setBuyersPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] disabled:opacity-40"
                      aria-label="Նախորդ էջ"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={safeBuyersPage >= buyersTotalPages}
                      onClick={() => setBuyersPage((p) => Math.min(buyersTotalPages, p + 1))}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] disabled:opacity-40"
                      aria-label="Հաջորդ էջ"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        ) : subscribers.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#6B7280]">
            Բաժանորդագրված էլ․ հասցեներ չկան
          </div>
        ) : (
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
                {pagedSubscribers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#1F2937]">
                        <Mail className="h-3.5 w-3.5 text-[#3BB77E]" />
                        {s.email}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-[#6B7280]">
                      {formatAdminDate(s.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill tone={s.isActive ? 'emerald' : 'amber'}>
                        {s.isActive ? 'Ակտիվ' : 'Անջատված'}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {subsTotalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#F1F5F9] px-5 py-3 text-xs text-[#64748B]">
                <span>
                  Էջ {safeSubsPage} / {subsTotalPages} ({subscribersTotal} բաժանորդ)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeSubsPage <= 1}
                    onClick={() => setSubsPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] disabled:opacity-40"
                    aria-label="Նախորդ էջ"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safeSubsPage >= subsTotalPages}
                    onClick={() => setSubsPage((p) => Math.min(subsTotalPages, p + 1))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] disabled:opacity-40"
                    aria-label="Հաջորդ էջ"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </AdminPageReveal>
  )
}
