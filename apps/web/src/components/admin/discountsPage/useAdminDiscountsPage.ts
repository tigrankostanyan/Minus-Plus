import { useCallback, useEffect, useState } from 'react'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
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

export type DiscountTab = 'deals' | 'banners' | 'slides'

export const DISCOUNT_TABS: Array<{ id: DiscountTab; label: string }> = [
  { id: 'deals', label: 'Օրվա առաջարկներ' },
  { id: 'banners', label: 'Պրոմո բաններներ' },
  { id: 'slides', label: 'Գլխավոր սլայդեր' },
]

export interface DeleteDialogState {
  title: string
  description: string
  onConfirm: () => Promise<void>
}

export function useAdminDiscountsPage() {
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

  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState | null>(null)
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
      showToast(
        err instanceof Error ? err.message : 'Կարգավիճակի փոփոխությունը ձախողվեց',
        'Սխալ',
      )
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

  const toggleDealActive = (deal: AdminDeal) => {
    void handleToggleActive(
      `deal-${deal.dbId}`,
      () => updateDeal(deal.dbId, { isActive: !deal.isActive }),
      deal.isActive ? 'Առաջարկը անջատվեց' : 'Առաջարկը ակտիվացվեց',
    )
  }

  const toggleBannerActive = (banner: AdminPromoBanner) => {
    void handleToggleActive(
      `banner-${banner.dbId}`,
      () => updatePromoBanner(banner.dbId, { isActive: !banner.isActive }),
      banner.isActive ? 'Բանները անջատվեց' : 'Բանները ակտիվացվեց',
    )
  }

  const toggleSlideActive = (slide: AdminHeroSlide) => {
    void handleToggleActive(
      `slide-${slide.dbId}`,
      () => updateHeroSlide(slide.dbId, { isActive: !slide.isActive }),
      slide.isActive ? 'Սլայդը անջատվեց' : 'Սլայդը ակտիվացվեց',
    )
  }

  const requestDeleteDeal = (deal: AdminDeal) => {
    setDeleteDialog({
      title: 'Ջնջել առաջարկը',
      description: `Ջնջե՞լ «${deal.name}» օրվա առաջարկը։`,
      onConfirm: async () => {
        await deleteDeal(deal.dbId)
        setDeals((prev) => prev.filter((x) => x.dbId !== deal.dbId))
        showToast('Առաջարկը ջնջվեց')
        void loadAll()
      },
    })
  }

  const requestDeleteBanner = (banner: AdminPromoBanner, categoryLabel: string) => {
    setDeleteDialog({
      title: 'Ջնջել պրոմո բանները',
      description: `Ջնջե՞լ «${categoryLabel}» բանները։`,
      onConfirm: async () => {
        await deletePromoBanner(banner.dbId)
        setBanners((prev) => prev.filter((x) => x.dbId !== banner.dbId))
        showToast('Բանները ջնջվեց')
        void loadAll()
      },
    })
  }

  const requestDeleteSlide = (slide: AdminHeroSlide) => {
    const categoryLabel = slide.category
      ? categories.find((c) => c.slug === slide.category)?.name || slide.category
      : 'Բոլոր ապրանքները (Խանութ)'
    setDeleteDialog({
      title: 'Ջնջել սլայդը',
      description: `Ջնջե՞լ «${categoryLabel}» սլայդը։`,
      onConfirm: async () => {
        await deleteHeroSlide(slide.dbId)
        setSlides((prev) => prev.filter((x) => x.dbId !== slide.dbId))
        showToast('Սլայդը ջնջվեց')
        void loadAll()
      },
    })
  }

  const handleConfirmDelete = async () => {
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
  }

  return {
    tab,
    setTab,
    loading,
    togglingKey,
    deals,
    banners,
    slides,
    categories,
    dealModalOpen,
    setDealModalOpen,
    editingDeal,
    setEditingDeal,
    bannerModalOpen,
    setBannerModalOpen,
    editingBanner,
    setEditingBanner,
    slideModalOpen,
    setSlideModalOpen,
    editingSlide,
    setEditingSlide,
    deleteDialog,
    setDeleteDialog,
    deleting,
    loadAll,
    handleAddClick,
    toggleDealActive,
    toggleBannerActive,
    toggleSlideActive,
    requestDeleteDeal,
    requestDeleteBanner,
    requestDeleteSlide,
    handleConfirmDelete,
  }
}
