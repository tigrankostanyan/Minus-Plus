import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import {
  getNotificationSettings,
  testNotificationChannel,
  updateNotificationSettings,
  type AdminNotificationSettings,
} from '~/services/adminApi'

export function useNotificationSettingsForm() {
  const { showToast } = useToastActions()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testingChannel, setTestingChannel] = useState<'telegram' | 'whatsapp' | null>(null)
  const [meta, setMeta] = useState<AdminNotificationSettings | null>(null)

  const [adminBaseUrl, setAdminBaseUrl] = useState('')

  const [tgEnabled, setTgEnabled] = useState(false)
  const [tgBotToken, setTgBotToken] = useState('')
  const [tgChatId, setTgChatId] = useState('')

  const [waEnabled, setWaEnabled] = useState(false)
  const [waProvider, setWaProvider] = useState<'callmebot' | 'meta'>('callmebot')
  const [waCallmebotPhone, setWaCallmebotPhone] = useState('')
  const [waCallmebotApiKey, setWaCallmebotApiKey] = useState('')
  const [waPhoneNumberId, setWaPhoneNumberId] = useState('')
  const [waAccessToken, setWaAccessToken] = useState('')
  const [waRecipientPhone, setWaRecipientPhone] = useState('')

  const hydrate = useCallback((data: AdminNotificationSettings) => {
    setMeta(data)
    setAdminBaseUrl(
      data.adminBaseUrl || (typeof window !== 'undefined' ? window.location.origin : ''),
    )
    setTgEnabled(data.telegram.enabled)
    setTgBotToken('')
    setTgChatId(data.telegram.chatId || '')

    setWaEnabled(data.whatsapp.enabled)
    setWaProvider(data.whatsapp.provider)
    setWaCallmebotPhone(data.whatsapp.callmebotPhone || '')
    setWaCallmebotApiKey('')
    setWaPhoneNumberId(data.whatsapp.phoneNumberId || '')
    setWaAccessToken('')
    setWaRecipientPhone(data.whatsapp.recipientPhone || '')
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getNotificationSettings()
      hydrate(data)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց բեռնել ծանուցումների կարգավորումները',
        'Սխալ',
      )
    } finally {
      setLoading(false)
    }
  }, [hydrate, showToast])

  useEffect(() => {
    void load()
  }, [load])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const updated = await updateNotificationSettings({
        adminBaseUrl: adminBaseUrl.trim(),
        telegram: {
          enabled: tgEnabled,
          chatId: tgChatId.trim(),
          ...(tgBotToken.trim() ? { botToken: tgBotToken.trim() } : {}),
        },
        whatsapp: {
          enabled: waEnabled,
          provider: waProvider,
          callmebotPhone: waCallmebotPhone.trim(),
          ...(waCallmebotApiKey.trim() ? { callmebotApiKey: waCallmebotApiKey.trim() } : {}),
          phoneNumberId: waPhoneNumberId.trim(),
          ...(waAccessToken.trim() ? { accessToken: waAccessToken.trim() } : {}),
          recipientPhone: waRecipientPhone.trim(),
        },
      })
      hydrate(updated)
      showToast('Telegram և WhatsApp կարգավորումները պահպանվեցին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Պահպանման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async (channel: 'telegram' | 'whatsapp') => {
    if (testingChannel) return
    setTestingChannel(channel)
    try {
      const res = await testNotificationChannel(channel)
      showToast(res.message)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց ուղարկել թեստային հաղորդագրությունը',
        'Սխալ',
      )
    } finally {
      setTestingChannel(null)
    }
  }

  return {
    loading,
    saving,
    testingChannel,
    meta,
    adminBaseUrl,
    setAdminBaseUrl,
    tgEnabled,
    setTgEnabled,
    tgBotToken,
    setTgBotToken,
    tgChatId,
    setTgChatId,
    waEnabled,
    setWaEnabled,
    waProvider,
    setWaProvider,
    waCallmebotPhone,
    setWaCallmebotPhone,
    waCallmebotApiKey,
    setWaCallmebotApiKey,
    waPhoneNumberId,
    setWaPhoneNumberId,
    waAccessToken,
    setWaAccessToken,
    waRecipientPhone,
    setWaRecipientPhone,
    handleSave,
    handleTest,
  }
}
