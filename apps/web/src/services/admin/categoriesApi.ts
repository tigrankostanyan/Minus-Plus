import { request } from './client'
import type { AdminCategory } from './types'

export async function getAdminCategories(): Promise<AdminCategory[]> {
  const res = await request<{ categories: AdminCategory[] }>(
    '/categories?includeInactive=true',
  )
  return res.categories ?? []
}

export async function createCategory(
  payload: FormData | Record<string, unknown>,
): Promise<AdminCategory> {
  const res = await request<{ category: AdminCategory }>('/categories', {
    method: 'POST',
    body: payload,
  })
  return res.category
}

export async function updateCategory(
  id: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminCategory> {
  const res = await request<{ category: AdminCategory }>(`/categories/${id}`, {
    method: 'PATCH',
    body: payload,
  })
  return res.category
}

export async function deleteCategory(id: number): Promise<void> {
  await request(`/categories/${id}`, { method: 'DELETE' })
}
