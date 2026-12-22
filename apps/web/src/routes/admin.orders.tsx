import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { AdminPagination, ConfirmDialog } from '~/components/admin/AdminUi'
import { OrderDetailModal } from '~/components/admin/OrderDetailModal'
import { OrderItemsDrawer } from '~/components/admin/OrderItemsDrawer'
import { StockReviewModal } from '~/components/admin/StockReviewModal'
import { OrdersTable } from '~/components/admin/ordersPage/OrdersTable'
import { OrdersToolbar } from '~/components/admin/ordersPage/OrdersToolbar'
import { useAdminOrdersPage } from '~/components/admin/ordersPage/useAdminOrdersPage'

export const Route = createFileRoute('/admin/orders')({
  validateSearch: (search: Record<string, unknown>): { order?: string } => ({
    order: typeof search.order === 'string' && search.order.trim() ? search.order.trim() : undefined,
  }),
  component: AdminOrdersPage,
})

function AdminOrdersPage() {
  const navigate = useNavigate()
  const { order: deepLinkOrderNumber } = Route.useSearch()
  const state = useAdminOrdersPage(deepLinkOrderNumber)

  return (
    <AdminPageReveal loading={state.loading} label="Բեռնվում են պատվերները...">
      <div className="space-y-5">
        <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
          <OrdersToolbar
            statusFilter={state.statusFilter}
            paymentFilter={state.paymentFilter}
            searchQuery={state.searchQuery}
            searchError={state.searchError}
            sseConnected={state.sseConnected}
            reviewCount={state.reviewCount}
            onStatusChange={(val) => {
              state.setStatusFilter(val)
              state.setPage(1)
            }}
            onPaymentChange={(val) => {
              state.setPaymentFilter(val)
              state.setPage(1)
            }}
            onSearchChange={(raw) => {
              state.sanitizeOrderSearchChange(raw, (val) => {
                state.setSearchQuery(val)
                state.setPage(1)
              })
            }}
            onSearchBlur={() => state.sanitizeOrderSearchBlur(state.searchQuery, state.setSearchQuery)}
            onOpenReview={() => state.setReviewOpen(true)}
          />

          <OrdersTable
            orders={state.orders}
            loading={state.loading}
            drawerOrderId={state.drawerOrder?.id ?? null}
            updatingByOrderId={state.updatingByOrderId}
            onOpenDrawer={state.setDrawerOrder}
            onSelectOrder={state.setSelectedOrder}
            onDeleteOrder={state.setDeleteTarget}
            onQuickStatusChange={(ord, next) => void state.handleQuickStatusChange(ord, next)}
          />

          <AdminPagination
            page={state.page}
            totalPages={state.totalPages}
            onPageChange={state.setPage}
          />
        </div>

        <OrderItemsDrawer
          order={state.drawerOrder}
          onClose={() => state.setDrawerOrder(null)}
          onOpenFullDetails={(ord) => {
            state.setDrawerOrder(null)
            state.setSelectedOrder(ord)
          }}
        />

        <OrderDetailModal
          open={Boolean(state.selectedOrder)}
          onClose={() => {
            state.setSelectedOrder(null)
            if (deepLinkOrderNumber) {
              void navigate({ to: '/admin/orders', search: {}, replace: true })
            }
          }}
          order={state.selectedOrder}
          onUpdated={state.handleOrderUpdated}
        />

        <StockReviewModal
          open={state.reviewOpen}
          onClose={() => state.setReviewOpen(false)}
          onChanged={state.setReviewCount}
        />

        <ConfirmDialog
          open={Boolean(state.deleteTarget)}
          onClose={() => state.setDeleteTarget(null)}
          onConfirm={() => void state.handleConfirmDelete()}
          title="Ջնջել պատվերը"
          description={`Վստա՞հ եք, որ ցանկանում եք ջնջել #${state.deleteTarget?.orderNumber ?? ''} պատվերը։`}
          loading={state.deleting}
        />
      </div>
    </AdminPageReveal>
  )
}
