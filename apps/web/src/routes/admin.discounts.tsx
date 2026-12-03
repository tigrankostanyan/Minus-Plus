import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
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
      <div className="rounded-[22px] border border-[#EEF2F6] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 pt-4">
          <div className="flex flex-wrap items-center gap-5">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'border-[#10B981] font-bold text-[#0F172A]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAddClick}
            className="mb-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10C971] to-[#059E56] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
          >
            <Plus className="h-4 w-4" />
            <span>Ավելացնել</span>
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#10B981]" />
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
                                className="h-10 w-10 shrink-0 rounded-xl border border-[#EFEFF2] object-cover"
                              />
                              <div>
                                <p className="font-semibold text-[#1F2937]">{d.name}</p>
                                <p className="text-[11px] text-[#6B7280]">{d.producer}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 font-mono text-[#4B5563]">
                            {d.productId}
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span className="font-bold text-[#249360]">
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
                                className="inline-flex items-center gap-1 font-semibold text-[#249360] hover:underline"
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
                                      showToast('Առաջարկը ջնջվեց')
                                      await loadAll()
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
                {banners.map((b) => {
                  const img = getPromoBannerImageUrl(b.files, 'large') || b.image
                  return (
                    <div
                      key={b.dbId}
                      className="flex flex-col justify-between rounded-2xl border border-[#EFEFF2] bg-white p-4"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={img}
                          alt={b.title}
                          className="h-16 w-16 shrink-0 rounded-xl border border-[#EFEFF2] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#6B7280]">
                              {b.category}
                            </span>
                            <button
                              type="button"
                              disabled={togglingKey === `banner-${b.dbId}`}
                              onClick={() =>
                                void handleToggleActive(
                                  `banner-${b.dbId}`,
                                  () => updatePromoBanner(b.dbId, { isActive: !b.isActive }),
                                  b.isActive ? 'Բանները անջատվեց' : 'Բանները ակտիվացվեց',
                                )
                              }
                              className="disabled:opacity-60"
                            >
                              <StatusPill tone={b.isActive ? 'emerald' : 'amber'}>
                                {b.isActive ? 'Ակտիվ' : 'Անջատված'}
                              </StatusPill>
                            </button>
                          </div>
                          <p className="mt-1 text-sm font-bold text-[#1F2937]">{b.title}</p>
                          <p className="mt-1 text-xs text-[#6B7280]">Կոճակ՝ {b.ctaLabel}</p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#F3F4F6] pt-3">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/10"
                            style={{ backgroundColor: b.bgColor }}
                          />
                          {b.bgColor}
                        </span>
                        <div className="flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBanner(b)
                              setBannerModalOpen(true)
                            }}
                            className="font-semibold text-[#249360] hover:underline"
                          >
                            Խմբագրել
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteDialog({
                                title: 'Ջնջել պրոմո բանները',
                                description: `Ջնջե՞լ «${b.title}» բանները։`,
                                onConfirm: async () => {
                                  await deletePromoBanner(b.dbId)
                                  showToast('Բանները ջնջվեց')
                                  await loadAll()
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
              <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-2">
                {slides.map((s) => {
                  const img = getHeroSlideImageUrl(s.files, 'large') || s.image
                  return (
                    <div
                      key={s.dbId}
                      className="flex flex-col justify-between rounded-2xl border border-[#EFEFF2] bg-white p-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <img
                          src={img}
                          alt={s.title}
                          className="h-20 w-24 shrink-0 rounded-xl border border-[#EFEFF2] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-[#F3FBF7] px-2 py-0.5 text-[11px] font-semibold text-[#249360]">
                              {s.badge || s.id}
                            </span>
                            <button
                              type="button"
                              disabled={togglingKey === `slide-${s.dbId}`}
                              onClick={() =>
                                void handleToggleActive(
                                  `slide-${s.dbId}`,
                                  () => updateHeroSlide(s.dbId, { isActive: !s.isActive }),
                                  s.isActive ? 'Սլայդը անջատվեց' : 'Սլայդը ակտիվացվեց',
                                )
                              }
                              className="disabled:opacity-60"
                            >
                              <StatusPill tone={s.isActive ? 'emerald' : 'amber'}>
                                {s.isActive ? 'Ակտիվ' : 'Անջատված'}
                              </StatusPill>
                            </button>
                          </div>
                          <p className="mt-1.5 text-sm font-bold text-[#1F2937]">
                            {s.title}
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs text-[#6B7280]">
                            {s.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#F3F4F6] pt-3">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/10"
                            style={{ backgroundColor: s.bgColor }}
                          />
                          {s.bgColor}
                        </span>
                        <div className="flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSlide(s)
                              setSlideModalOpen(true)
                            }}
                            className="font-semibold text-[#249360] hover:underline"
                          >
                            Խմբագրել
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteDialog({
                                title: 'Ջնջել սլայդը',
                                description: `Ջնջե՞լ «${s.title}» սլայդը։`,
                                onConfirm: async () => {
                                  await deleteHeroSlide(s.dbId)
                                  showToast('Սլայդը ջնջվեց')
                                  await loadAll()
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
