import { request } from './client'
import type { AdminDeal, AdminHeroSlide, AdminPromoBanner } from './types'

export async function getAdminDeals(): Promise<AdminDeal[]> {
  const res = await request<{ deals: AdminDeal[] }>('/deals?includeInactive=true')
  return res.deals ?? []
}

export async function createDeal(
  payload: FormData | Record<string, unknown>,
): Promise<AdminDeal> {
  const res = await request<{ deal: AdminDeal }>('/deals', {
    method: 'POST',
    body: payload,
  })
  return res.deal
}

export async function updateDeal(
  dbId: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminDeal> {
  const res = await request<{ deal: AdminDeal }>(`/deals/${dbId}`, {
    method: 'PATCH',
    body: payload,
  })
  return res.deal
}

export async function deleteDeal(dbId: number): Promise<void> {
  await request(`/deals/${dbId}`, { method: 'DELETE' })
}

export async function getAdminPromoBanners(): Promise<AdminPromoBanner[]> {
  const res = await request<{ promoBanners: AdminPromoBanner[] }>(
    '/promo-banners?includeInactive=true',
  )
  return res.promoBanners ?? []
}

export async function createPromoBanner(
  payload: FormData | Record<string, unknown>,
): Promise<AdminPromoBanner> {
  const res = await request<{ promoBanner: AdminPromoBanner }>('/promo-banners', {
    method: 'POST',
    body: payload,
  })
  return res.promoBanner
}

export async function updatePromoBanner(
  dbId: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminPromoBanner> {
  const res = await request<{ promoBanner: AdminPromoBanner }>(
    `/promo-banners/${dbId}`,
    {
      method: 'PATCH',
      body: payload,
    },
  )
  return res.promoBanner
}

export async function deletePromoBanner(dbId: number): Promise<void> {
  await request(`/promo-banners/${dbId}`, { method: 'DELETE' })
}

export async function getAdminHeroSlides(): Promise<AdminHeroSlide[]> {
  const res = await request<{ heroSlides: AdminHeroSlide[] }>(
    '/hero-slides?includeInactive=true',
  )
  return res.heroSlides ?? []
}

export async function createHeroSlide(
  payload: FormData | Record<string, unknown>,
): Promise<AdminHeroSlide> {
  const res = await request<{ heroSlide: AdminHeroSlide }>('/hero-slides', {
    method: 'POST',
    body: payload,
  })
  return res.heroSlide
}

export async function updateHeroSlide(
  dbId: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminHeroSlide> {
  const res = await request<{ heroSlide: AdminHeroSlide }>(`/hero-slides/${dbId}`, {
    method: 'PATCH',
    body: payload,
  })
  return res.heroSlide
}

export async function deleteHeroSlide(dbId: number): Promise<void> {
  await request(`/hero-slides/${dbId}`, { method: 'DELETE' })
}
