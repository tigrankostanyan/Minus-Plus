import { invalidateStorefrontCaches } from '~/services/productService'
import type { FaqItem } from '~/types/shop'
import { request } from './client'

export async function getAdminFaqs(): Promise<FaqItem[]> {
  const res = await request<{ faqs?: FaqItem[] }>('/faq')
  return Array.isArray(res.faqs) ? res.faqs : []
}

export async function createFaq(payload: {
  question: string
  answer: string
  category?: string
}): Promise<FaqItem> {
  const res = await request<{ faq: FaqItem }>('/faq', {
    method: 'POST',
    body: payload,
  })
  invalidateStorefrontCaches()
  return res.faq
}

export async function updateFaq(
  id: number,
  payload: {
    question?: string
    answer?: string
    category?: string
  },
): Promise<FaqItem> {
  const res = await request<{ faq: FaqItem }>(`/faq/${id}`, {
    method: 'PATCH',
    body: payload,
  })
  invalidateStorefrontCaches()
  return res.faq
}

export async function deleteFaq(id: number): Promise<void> {
  await request(`/faq/${id}`, { method: 'DELETE' })
  invalidateStorefrontCaches()
}
