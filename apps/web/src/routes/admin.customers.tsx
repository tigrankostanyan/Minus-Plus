import { createFileRoute } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { CustomersHeader } from '~/components/admin/customersPage/CustomersHeader'
import { BuyersTable, SubscribersTable } from '~/components/admin/customersPage/CustomersTables'
import { useAdminCustomersPage } from '~/components/admin/customersPage/useAdminCustomersPage'

export const Route = createFileRoute('/admin/customers')({
  component: AdminCustomersPage,
})

function AdminCustomersPage() {
  const state = useAdminCustomersPage()
  const showTableLoader =
    (state.tab === 'buyers' && state.loading) ||
    (state.tab === 'subscribers' && state.subsLoading)

  return (
    <AdminPageReveal loading={state.loading} label="Բեռնվում են հաճախորդները...">
      <div className="space-y-5">
        <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
          <CustomersHeader
            tab={state.tab}
            customersTotal={state.customersTotal}
            subscribersTotal={state.subscribersTotal}
            searchQuery={state.searchQuery}
            searchError={state.searchError}
            onTabChange={state.setTab}
            onSearchChange={(raw) =>
              state.sanitizeCustomerSearchChange(raw, (val) => {
                state.setSearchQuery(val)
                state.setBuyersPage(1)
              })
            }
            onSearchBlur={() =>
              state.sanitizeCustomerSearchBlur(state.searchQuery, state.setSearchQuery)
            }
          />

          {showTableLoader ? (
            <div className="flex min-h-[260px] items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
            </div>
          ) : state.tab === 'buyers' ? (
            <BuyersTable
              customers={state.customers}
              customersTotal={state.customersTotal}
              page={state.safeBuyersPage}
              totalPages={state.buyersTotalPages}
              onPageChange={state.setBuyersPage}
            />
          ) : (
            <SubscribersTable
              subscribers={state.subscribers}
              subscribersTotal={state.subscribersTotal}
              page={state.safeSubsPage}
              totalPages={state.subsTotalPages}
              onPageChange={state.setSubsPage}
            />
          )}
        </div>
      </div>
    </AdminPageReveal>
  )
}
