import { useCallback, useEffect, useRef, useState } from 'react'
import { useToastActions } from '~/context/ToastContext'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import {
  getAdminCustomersPage,
  getSubscribersPage,
  type CustomerSummary,
  type SubscriberItem,
} from '~/services/adminApi'
import { normalizeSearchQuery } from '~/utils/searchValidation'

export type CustomersTab = 'buyers' | 'subscribers'

const PAGE_SIZE = 25

export function useAdminCustomersPage() {
  const { showToast } = useToastActions()
  const [tab, setTab] = useState<CustomersTab>('buyers')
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

  const loadSubscribers = useCallback(
    async (pageToLoad: number) => {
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
    },
    [showToast],
  )

  // Fetch only the subscriber total cheaply until the subscribers tab is opened.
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
  const subsTotalPages = Math.max(1, Math.ceil(subscribersTotal / PAGE_SIZE))

  return {
    tab,
    setTab,
    customers,
    customersTotal,
    subscribers,
    subscribersTotal,
    searchQuery,
    setSearchQuery,
    searchError,
    sanitizeCustomerSearchChange,
    sanitizeCustomerSearchBlur,
    loading,
    subsLoading,
    buyersTotalPages,
    safeBuyersPage: Math.min(buyersPage, buyersTotalPages),
    setBuyersPage,
    subsTotalPages,
    safeSubsPage: Math.min(subsPage, subsTotalPages),
    setSubsPage,
  }
}
