import { createFileRoute } from '@tanstack/react-router'
import { Loader2, Plus } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { ConfirmDialog } from '~/components/admin/AdminUi'
import {
  DealModal,
  HeroSlideModal,
  PromoBannerModal,
} from '~/components/admin/DiscountsModals'
import { HeroVisualPreviewEditor } from '~/components/admin/HeroVisualPreviewEditor'
import { DealsTabTable } from '~/components/admin/discountsPage/DealsTabTable'
import { PromoBannersTabGrid } from '~/components/admin/discountsPage/PromoBannersTabGrid'
import { ShopHeroBannerSection } from '~/components/admin/discountsPage/ShopHeroBannerSection'
import {
  DISCOUNT_TABS,
  useAdminDiscountsPage,
} from '~/components/admin/discountsPage/useAdminDiscountsPage'

export const Route = createFileRoute('/admin/discounts')({
  component: AdminDiscountsPage,
})

function AdminDiscountsPage() {
  const page = useAdminDiscountsPage()

  return (
    <AdminPageReveal loading={page.loading} label="Բեռնվում են զեղչերը…">
      <div className="space-y-5">
        <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 pt-4">
            <div className="flex flex-wrap items-center gap-5">
              {DISCOUNT_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => page.setTab(item.id)}
                  className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
                    page.tab === item.id
                      ? 'border-[#10B468] font-bold text-[#1A2433]'
                      : 'border-transparent text-[#64748B] hover:text-[#1A2433]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={page.handleAddClick}
              className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              <span>Ավելացնել</span>
            </button>
          </div>

          {page.loading ? (
            <div className="flex min-h-[260px] items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
            </div>
          ) : (
            <>
              {page.tab === 'deals' && (
                <DealsTabTable
                  deals={page.deals}
                  togglingKey={page.togglingKey}
                  onToggleActive={page.toggleDealActive}
                  onEdit={(d) => {
                    page.setEditingDeal(d)
                    page.setDealModalOpen(true)
                  }}
                  onDelete={page.requestDeleteDeal}
                />
              )}

              {page.tab === 'banners' && (
                <>
                  <PromoBannersTabGrid
                    banners={page.banners}
                    categories={page.categories}
                    togglingKey={page.togglingKey}
                    onToggleActive={page.toggleBannerActive}
                    onEdit={(b) => {
                      page.setEditingBanner(b)
                      page.setBannerModalOpen(true)
                    }}
                    onDelete={page.requestDeleteBanner}
                  />
                  <ShopHeroBannerSection />
                </>
              )}

              {page.tab === 'slides' && (
                <div className="p-5">
                  <HeroVisualPreviewEditor
                    slides={page.slides}
                    banners={page.banners}
                    categories={page.categories}
                    togglingKey={page.togglingKey}
                    onEditSlide={(s) => {
                      page.setEditingSlide(s)
                      page.setSlideModalOpen(true)
                    }}
                    onAddSlide={() => {
                      page.setEditingSlide(null)
                      page.setSlideModalOpen(true)
                    }}
                    onToggleSlideActive={page.toggleSlideActive}
                    onDeleteSlide={page.requestDeleteSlide}
                    onEditBanner={(b) => {
                      page.setEditingBanner(b)
                      page.setBannerModalOpen(true)
                    }}
                    onToggleBannerActive={page.toggleBannerActive}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <DealModal
          open={page.dealModalOpen}
          onClose={() => page.setDealModalOpen(false)}
          deal={page.editingDeal}
          onSaved={() => void page.loadAll()}
        />
        <PromoBannerModal
          open={page.bannerModalOpen}
          onClose={() => page.setBannerModalOpen(false)}
          banner={page.editingBanner}
          categories={page.categories}
          onSaved={() => void page.loadAll()}
        />
        <HeroSlideModal
          open={page.slideModalOpen}
          onClose={() => page.setSlideModalOpen(false)}
          slide={page.editingSlide}
          categories={page.categories}
          onSaved={() => void page.loadAll()}
        />

        <ConfirmDialog
          open={Boolean(page.deleteDialog)}
          onClose={() => page.setDeleteDialog(null)}
          onConfirm={() => void page.handleConfirmDelete()}
          title={page.deleteDialog?.title ?? ''}
          description={page.deleteDialog?.description ?? ''}
          loading={page.deleting}
        />
      </div>
    </AdminPageReveal>
  )
}
