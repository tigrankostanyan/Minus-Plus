import type { SiteImageSlot } from '~/lib/media'
import { invalidateStorefrontCaches } from '~/services/productService'
import type { AboutInfo, AboutPageContent, SiteSettingsData } from '~/types/shop'
import { request } from './client'
import type { ContactMessageItem, FullStoreContact, SubscriberItem } from './types'

export interface AdminNotificationSettings {
  adminBaseUrl: string
  telegram: {
    enabled: boolean
    botTokenConfigured: boolean
    botTokenMask: string
    chatId: string
  }
  whatsapp: {
    enabled: boolean
    provider: 'callmebot' | 'meta'
    callmebotPhone: string
    callmebotApiKeyConfigured: boolean
    callmebotApiKeyMask: string
    phoneNumberId: string
    accessTokenConfigured: boolean
    accessTokenMask: string
    recipientPhone: string
  }
}

export interface UpdateNotificationSettingsPayload {
  adminBaseUrl?: string
  telegram?: {
    enabled?: boolean
    botToken?: string
    clearBotToken?: boolean
    chatId?: string
  }
  whatsapp?: {
    enabled?: boolean
    provider?: 'callmebot' | 'meta'
    callmebotPhone?: string
    callmebotApiKey?: string
    clearCallmebotApiKey?: boolean
    phoneNumberId?: string
    accessToken?: string
    clearAccessToken?: boolean
    recipientPhone?: string
  }
}

export async function getContact(): Promise<FullStoreContact | null> {
  const res = await request<{ contact: FullStoreContact }>('/contact')
  return res.contact ?? null
}

export async function updateContact(
  payload: Partial<FullStoreContact>,
): Promise<FullStoreContact> {
  const res = await request<{ contact: FullStoreContact }>('/contact', {
    method: 'PATCH',
    body: payload,
  })
  invalidateStorefrontCaches()
  return res.contact
}

export async function getContactMessages(signal?: AbortSignal): Promise<ContactMessageItem[]> {
  const res = await request<{ items: ContactMessageItem[] }>('/contact/message?limit=100', {
    signal,
  })
  return res.items ?? []
}

export async function deleteContactMessage(id: number): Promise<void> {
  await request(`/contact/message/${id}`, { method: 'DELETE' })
}

export async function getSubscribersPage(params?: {
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<{ items: SubscriberItem[]; total: number; page: number; limit: number }> {
  const page = params?.page ?? 1
  const limit = params?.limit ?? 25
  const sp = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  const res = await request<{
    items?: SubscriberItem[]
    total?: number
    page?: number
    limit?: number
  }>(`/contact/subscribers?${sp.toString()}`, { signal: params?.signal })
  const items = res.items ?? []
  return {
    items,
    total: typeof res.total === 'number' ? res.total : items.length,
    page: res.page ?? page,
    limit: res.limit ?? limit,
  }
}

export async function getSubscribers(signal?: AbortSignal): Promise<SubscriberItem[]> {
  const res = await getSubscribersPage({ page: 1, limit: 200, signal })
  return res.items
}

export async function getAboutSettings(): Promise<AboutInfo | null> {
  const res = await request<{ data: AboutInfo }>('/about-settings')
  return res.data ?? null
}

export async function updateAboutSettings(payload: {
  title: string
  description: string
  content?: AboutPageContent | null
  image?: File | null
}): Promise<AboutInfo> {
  if (payload.image) {
    const formData = new FormData()
    formData.append('title', payload.title)
    formData.append('description', payload.description)
    if (payload.content !== undefined) {
      formData.append('content', JSON.stringify(payload.content))
    }
    formData.append('about_img', payload.image)
    const res = await request<{ data: AboutInfo }>('/about-settings', {
      method: 'PUT',
      body: formData,
    })
    return res.data
  }
  const res = await request<{ data: AboutInfo }>('/about-settings', {
    method: 'PUT',
    body: {
      title: payload.title,
      description: payload.description,
      ...(payload.content !== undefined ? { content: payload.content } : {}),
    },
  })
  return res.data
}

export async function deleteAboutImage(): Promise<void> {
  await request('/about-settings/image', { method: 'DELETE' })
}

export async function deleteAdminImage(fileId: number): Promise<void> {
  await request(`/image/${fileId}`, { method: 'DELETE' })
  invalidateStorefrontCaches()
}

export async function getSiteSettings(): Promise<SiteSettingsData | null> {
  const res = await request<{ data: SiteSettingsData }>('/site-settings')
  return res.data ?? null
}

export async function updateSiteLogo(file: File): Promise<SiteSettingsData> {
  const formData = new FormData()
  formData.append('logo_img', file)
  const res = await request<{ data: SiteSettingsData }>('/site-settings', {
    method: 'PUT',
    body: formData,
  })
  invalidateStorefrontCaches()
  return res.data
}

export async function deleteSiteLogo(): Promise<void> {
  await request('/site-settings/logo', { method: 'DELETE' })
  invalidateStorefrontCaches()
}

export async function updateSiteImage(
  slot: SiteImageSlot,
  file: File,
): Promise<SiteSettingsData> {
  const formData = new FormData()
  formData.append(slot, file)
  const res = await request<{ data: SiteSettingsData }>('/site-settings', {
    method: 'PUT',
    body: formData,
  })
  invalidateStorefrontCaches()
  return res.data
}

export async function deleteSiteImage(slot: SiteImageSlot): Promise<void> {
  await request(`/site-settings/image/${slot}`, { method: 'DELETE' })
  invalidateStorefrontCaches()
}

export async function getNotificationSettings(): Promise<AdminNotificationSettings> {
  const res = await request<{ data: AdminNotificationSettings }>('/site-settings/notifications')
  return res.data
}

export async function updateNotificationSettings(
  payload: UpdateNotificationSettingsPayload,
): Promise<AdminNotificationSettings> {
  const res = await request<{ data: AdminNotificationSettings }>('/site-settings/notifications', {
    method: 'PUT',
    body: payload,
  })
  return res.data
}

export async function testNotificationChannel(
  channel: 'telegram' | 'whatsapp',
): Promise<{ message: string }> {
  const res = await request<{ message?: string }>('/site-settings/notifications/test', {
    method: 'POST',
    body: { channel },
  })
  return { message: res.message || 'Թեստային հաղորդագրությունը ուղարկվեց' }
}
