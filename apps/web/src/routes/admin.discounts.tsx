import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Camera, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { HeroVisualPreviewEditor } from '~/components/admin/HeroVisualPreviewEditor'
import { ConfirmDialog, StatusPill } from '~/components/admin/AdminUi'
import {
  DealModal,
  HeroSlideModal,
  PromoBannerModal,
} from '~/components/admin/DiscountsModals'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import {
  getDealImageUrl,
  getHeroSlideImageUrl,
  getPromoBannerImageUrl,
} from '~/lib/media'
import {
  deleteDeal,
  deleteHeroSlide,
  deletePromoBanner,
  getAdminCategories,
  getAdminDeals,
  getAdminHeroSlides,
  getAdminPromoBanners,
  updateDeal,
  updateHeroSlide,
  updatePromoBanner,
  type AdminCategory,
  type AdminDeal,
  type AdminHeroSlide,
  type AdminPromoBanner,
} from '~/services/adminApi'
import { formatDram } from '~/utils/format'

export const Route = createFileRoute('/admin/discounts')({
  component: AdminDiscountsPage,
})

type DiscountTab = 'deals' | 'banners' | 'slides'

const TABS: Array<{ id: DiscountTab; label: string }> = [
  { id: 'deals', label: 'Օրվա առաջարկներ' },
  { id: 'banners', label: 'Պրոմո բաններներ' },
  { id: 'slides', label: 'Գլխավոր սլայդեր' },
]

function AdminDiscountsPage() {
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()
  const [tab, setTab] = useState<DiscountTab>('deals')
  const [loading, setLoading] = useState(true)
  const [togglingKey, setTogglingKey] = useState<string | null>(null)

  const [deals, setDeals] = useState<AdminDeal[]>([])
  const [banners, setBanners] = useState<AdminPromoBanner[]>([])
  const [slides, setSlides] = useState<AdminHeroSlide[]>([])
  const [categories, setCategories] = useState<AdminCategory[]>([])

  const [dealModalOpen, setDealModalOpen] = useState(false)
  const [editingDeal, setEditingDeal] = useState<AdminDeal | null>(null)

  const [bannerModalOpen, setBannerModalOpen] = useState(false)
  const [editingBanner, setEditingBanner] = useState<AdminPromoBanner | null>(null)

  const [slideModalOpen, setSlideModalOpen] = useState(false)
  const [editingSlide, setEditingSlide] = useState<AdminHeroSlide | null>(null)

  const [deleteDialog, setDeleteDialog] = useState<{
    title: string
    description: string
    onConfirm: () => Promise<void>
  } | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [dl, bn, sl, cat] = await Promise.all([
        getAdminDeals(),
        getAdminPromoBanners(),
        getAdminHeroSlides(),
        getAdminCategories(),
      ])
      setDeals(dl)
      setBanners(bn)
      setSlides(sl)
      setCategories(cat)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Տվյալների բեռնման սխալ', 'Սխալ')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleToggleActive = async (
    key: string,
    fn: () => Promise<unknown>,
    successMsg: string,
  ) => {
    if (togglingKey !== null) return
    setTogglingKey(key)
    try {
      await fn()
      showToast(successMsg)
      await loadAll()
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Կարգավիճակի փոփոխությունը ձախողվեց', 'Սխալ')
    } finally {
      setTogglingKey(null)
    }
  }

  const handleAddClick = () => {
    if (tab === 'deals') {
      setEditingDeal(null)
      setDealModalOpen(true)
    } else if (tab === 'banners') {
      setEditingBanner(null)
      setBannerModalOpen(true)
    } else {
      setEditingSlide(null)
      setSlideModalOpen(true)
    }
  }

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են զեղչերը...">
      <div className="space-y-5">
      <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 pt-4">
          <div className="flex flex-wrap items-center gap-5">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
                  tab === item.id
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
            onClick={handleAddClick}
            className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
          >
            <Plus className="h-4 w-4" />
            <span>Ավելացնել</span>
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
          </div>
        ) : (
          <>
            {tab === 'deals' && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[#64748B]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Առաջարկ</th>
                      <th className="px-3 py-3 font-semibold">Ապրանք</th>
                      <th className="px-3 py-3 font-semibold">Ակցիայի գին</th>
                      <th className="px-3 py-3 font-semibold">Տևողություն</th>
                      <th className="px-3 py-3 font-semibold">Կարգավիճակ</th>
                      <th className="px-5 py-3 text-right font-semibold">Գործողություն</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {deals.map((d) => {
                      const img = getDealImageUrl(d.files, 'large') || d.image
                      return (
                        <tr key={d.dbId} className="hover:bg-[#FAFAFB]">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <img
                                src={img}
                                alt={d.name}
                                className="h-10 w-10 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                              />
                              <div>
                                <p className="font-semibold text-[#1A2433]">{d.name}</p>
                                <p className="text-[11px] text-[#6B7280]">{d.producer}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 font-mono text-[#4B5563]">
                            {d.productId}
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span className="font-bold text-[#0E9F5A]">
                              {formatDram(d.price)}
                            </span>
                            <span className="ml-1.5 text-[11px] text-[#9CA3AF] line-through">
                              {formatDram(d.oldPrice)}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-[#4B5563]">
                            {d.endsAtOffsetHours} ժամ
                          </td>
                          <td className="px-3 py-3.5">
                            <button
                              type="button"
                              disabled={togglingKey === `deal-${d.dbId}`}
                              onClick={() =>
                                void handleToggleActive(
                                  `deal-${d.dbId}`,
                                  () => updateDeal(d.dbId, { isActive: !d.isActive }),
                                  d.isActive ? 'Առաջարկը անջատվեց' : 'Առաջարկը ակտիվացվեց',
                                )
                              }
                              className="disabled:opacity-60"
                            >
                              <StatusPill tone={d.isActive ? 'emerald' : 'amber'}>
                                {d.isActive ? 'Ակտիվ' : 'Անջատված'}
                              </StatusPill>
                            </button>
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDeal(d)
                                  setDealModalOpen(true)
                                }}
                                className="inline-flex items-center gap-1 font-semibold text-[#0E9F5A] hover:underline"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Խմբագրել</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteDialog({
                                    title: 'Ջնջել առաջարկը',
                                    description: `Ջնջե՞լ «${d.name}» օրվա առաջարկը։`,
                                    onConfirm: async () => {
                                      await deleteDeal(d.dbId)
                                      setDeals((prev) => prev.filter((x) => x.dbId !== d.dbId))
                                      showToast('Առաջարկը ջնջվեց')
                                      void loadAll()
                                    },
                                  })
                                }
                                className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'banners' && (
              <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
                {banners
                  .filter((b) => (b.placement ?? 'promo_row') === 'promo_row')
                  .map((b) => {
                  const img = getPromoBannerImageUrl(b.files, 'large') || b.image
                  const categoryLabel =
                    categories.find((c) => c.slug === b.category)?.name || b.category
                  return (
                    <div
                      key={b.dbId}
                      className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
                    >
                      <div className="group/banner relative aspect-[16/9] w-full overflow-hidden bg-[#F8FAFC]">
                        <img
                          src={img}
                          alt={categoryLabel}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover/banner:scale-[1.02]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBanner(b)
                            setBannerModalOpen(true)
                          }}
                          className="absolute inset-0 z-10 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover/banner:bg-black/30"
                        >
                          <span className="flex scale-95 items-center gap-2 rounded-lg bg-white/95 px-3.5 py-2 text-xs font-bold text-[#1A2433] opacity-0 shadow-lg backdrop-blur-xs transition-all duration-200 group-hover/banner:scale-100 group-hover/banner:opacity-100">
                            <Camera className="h-4 w-4 text-[#10B468]" />
                            <span>Խմբագրել նկարը</span>
                          </span>
                        </button>
                        <div className="absolute right-2.5 top-2.5 z-20">
                          <button
                            type="button"
                            disabled={togglingKey === `banner-${b.dbId}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              void handleToggleActive(
                                `banner-${b.dbId}`,
                                () => updatePromoBanner(b.dbId, { isActive: !b.isActive }),
                                b.isActive ? 'Բանները անջատվեց' : 'Բանները ակտիվացվեց',
                              )
                            }}
                            className="disabled:opacity-60"
                          >
                            <StatusPill tone={b.isActive ? 'emerald' : 'amber'}>
                              {b.isActive ? 'Ակտիվ' : 'Անջատված'}
                            </StatusPill>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 px-4 py-3">
                        <span className="truncate text-xs font-bold text-[#1A2433]">
                          {categoryLabel}
                        </span>
                        <div className="flex shrink-0 items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBanner(b)
                              setBannerModalOpen(true)
                            }}
                            className="font-semibold text-[#0E9F5A] hover:underline"
                          >
                            Խմբագրել
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteDialog({
                                title: 'Ջնջել պրոմո բանները',
                                description: `Ջնջե՞լ «${categoryLabel}» բանները։`,
                                onConfirm: async () => {
                                  await deletePromoBanner(b.dbId)
                                  setBanners((prev) => prev.filter((x) => x.dbId !== b.dbId))
                                  showToast('Բանները ջնջվեց')
                                  void loadAll()
                                },
                              })
                            }
                            className="rounded-lg p-1 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {tab === 'slides' && (
              <div className="p-5">
                <HeroVisualPreviewEditor
                  slides={slides}
                  banners={banners}
                  categories={categories}
                  togglingKey={togglingKey}
                  onEditSlide={(s) => {
                    setEditingSlide(s)
                    setSlideModalOpen(true)
                  }}
                  onAddSlide={() => {
                    setEditingSlide(null)
                    setSlideModalOpen(true)
                  }}
                  onToggleSlideActive={(s) =>
                    void handleToggleActive(
                      `slide-${s.dbId}`,
                      () => updateHeroSlide(s.dbId, { isActive: !s.isActive }),
                      s.isActive ? 'Սլայդը անջատվեց' : 'Սլայդը ակտիվացվեց',
                    )
                  }
                  onDeleteSlide={(s) => {
                    const categoryLabel = s.category
                      ? categories.find((c) => c.slug === s.category)?.name || s.category
                      : 'Բոլոր ապրանքները (Խանութ)'
                    setDeleteDialog({
                      title: 'Ջնջել սլայդը',
                      description: `Ջնջե՞լ «${categoryLabel}» սլայդը։`,
                      onConfirm: async () => {
                        await deleteHeroSlide(s.dbId)
                        setSlides((prev) => prev.filter((x) => x.dbId !== s.dbId))
                        showToast('Սլայդը ջնջվեց')
                        void loadAll()
                      },
                    })
                  }}
                  onEditBanner={(b) => {
                    setEditingBanner(b)
                    setBannerModalOpen(true)
                  }}
                  onToggleBannerActive={(b) =>
                    void handleToggleActive(
                      `banner-${b.dbId}`,
                      () => updatePromoBanner(b.dbId, { isActive: !b.isActive }),
                      b.isActive ? 'Բանները անջատվեց' : 'Բանները ակտիվացվեց',
                    )
                  }
                />
              </div>
            )}
          </>
        )}
      </div>

      <DealModal
        open={dealModalOpen}
        onClose={() => setDealModalOpen(false)}
        deal={editingDeal}
        onSaved={() => void loadAll()}
      />
      <PromoBannerModal
        open={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        banner={editingBanner}
        categories={categories}
        onSaved={() => void loadAll()}
      />
      <HeroSlideModal
        open={slideModalOpen}
        onClose={() => setSlideModalOpen(false)}
        slide={editingSlide}
        categories={categories}
        onSaved={() => void loadAll()}
      />

      <ConfirmDialog
        open={Boolean(deleteDialog)}
        onClose={() => setDeleteDialog(null)}
        onConfirm={async () => {
          if (!deleteDialog || deleting) return
          setDeleting(true)
          try {
            await deleteDialog.onConfirm()
            setDeleteDialog(null)
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Ջնջումը ձախողվեց', 'Սխալ')
          } finally {
            setDeleting(false)
          }
        }}
        title={deleteDialog?.title ?? ''}
        description={deleteDialog?.description ?? ''}
        loading={deleting}
      />
      </div>
    </AdminPageReveal>
  )
}
