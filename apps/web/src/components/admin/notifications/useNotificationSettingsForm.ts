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
  const [clearingTelegramToken, setClearingTelegramToken] = useState(false)
  const [meta, setMeta] = useState<AdminNotificationSettings | null>(null)

  const [adminBaseUrl, setAdminBaseUrl] = useState('')

  const [tgEnabled, setTgEnabledState] = useState(false)
  const [tgEnabledTouched, setTgEnabledTouched] = useState(false)
  const [tgBotToken, setTgBotToken] = useState('')
  const [tgChatId, setTgChatId] = useState('')

  const setTgEnabled = useCallback((value: boolean) => {
    setTgEnabledTouched(true)
    setTgEnabledState(value)
  }, [])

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
    setTgEnabledState(data.telegram.enabled)
    setTgEnabledTouched(false)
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

  const hasUnsavedChanges = useCallback((): boolean => {
    if (!meta) return false
    return (
      adminBaseUrl.trim() !== (meta.adminBaseUrl || '') ||
      tgEnabled !== meta.telegram.enabled ||
      Boolean(tgBotToken.trim()) ||
      tgChatId.trim() !== (meta.telegram.chatId || '') ||
      waEnabled !== meta.whatsapp.enabled ||
      waProvider !== meta.whatsapp.provider ||
      waCallmebotPhone.trim() !== (meta.whatsapp.callmebotPhone || '') ||
      Boolean(waCallmebotApiKey.trim()) ||
      waPhoneNumberId.trim() !== (meta.whatsapp.phoneNumberId || '') ||
      Boolean(waAccessToken.trim()) ||
      waRecipientPhone.trim() !== (meta.whatsapp.recipientPhone || '')
    )
  }, [
    meta,
    adminBaseUrl,
    tgEnabled,
    tgBotToken,
    tgChatId,
    waEnabled,
    waProvider,
    waCallmebotPhone,
    waCallmebotApiKey,
    waPhoneNumberId,
    waAccessToken,
    waRecipientPhone,
  ])

  const saveCurrentSettings = async () => {
    const autoEnableTelegram =
      !meta?.telegram.botTokenConfigured &&
      Boolean(tgBotToken.trim()) &&
      Boolean(tgChatId.trim()) &&
      !tgEnabledTouched
    const effectiveTgEnabled = autoEnableTelegram ? true : tgEnabled

    const updated = await updateNotificationSettings({
      adminBaseUrl: adminBaseUrl.trim(),
      telegram: {
        enabled: effectiveTgEnabled,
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
    return updated
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await saveCurrentSettings()
      showToast('Telegram և WhatsApp կարգավորումները պահպանվեցին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Պահպանման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async (channel: 'telegram' | 'whatsapp') => {
    if (testingChannel || clearingTelegramToken) return
    setTestingChannel(channel)
    try {
      if (hasUnsavedChanges()) {
        await saveCurrentSettings()
      }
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

  const handleClearTelegramToken = async () => {
    if (clearingTelegramToken || saving || testingChannel) return
    setClearingTelegramToken(true)
    try {
      const updated = await updateNotificationSettings({
        telegram: { clearBotToken: true, enabled: false, chatId: '' },
      })
      hydrate(updated)
      showToast('Telegram բոտը անջատվեց և token-ը մաքրվեց')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց մաքրել Telegram բոտը',
        'Սխալ',
      )
    } finally {
      setClearingTelegramToken(false)
    }
  }

  return {
    loading,
    saving,
    testingChannel,
    clearingTelegramToken,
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
    handleClearTelegramToken,
  }
}
