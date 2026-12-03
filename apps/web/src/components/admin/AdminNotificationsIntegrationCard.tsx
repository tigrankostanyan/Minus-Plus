import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Globe, Loader2, MessageCircle, Send } from 'lucide-react'
import { useToastActions } from '~/context/ToastContext'
import {
  getNotificationSettings,
  testNotificationChannel,
  updateNotificationSettings,
  type AdminNotificationSettings,
} from '~/services/adminApi'

export function AdminNotificationsIntegrationCard() {
  const { showToast } = useToastActions()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testingChannel, setTestingChannel] = useState<'telegram' | 'whatsapp' | null>(null)
  const [meta, setMeta] = useState<AdminNotificationSettings | null>(null)

  const [adminBaseUrl, setAdminBaseUrl] = useState('')

  // Telegram
  const [tgEnabled, setTgEnabled] = useState(false)
  const [tgBotToken, setTgBotToken] = useState('')
  const [tgChatId, setTgChatId] = useState('')

  // WhatsApp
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

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#3BB77E]" />
      </div>
    )
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Site / Admin Base URL */}
      <div className="rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#10B981]" />
            <h3 className="text-sm font-bold text-[#1F2937]">Կայքի հղում (պատվերների ուղիղ հղման համար)</h3>
          </div>
          {typeof window !== 'undefined' && (
            <button
              type="button"
              onClick={() => setAdminBaseUrl(window.location.origin)}
              className="rounded-lg border border-[#BCE3C9] bg-[#F3FBF7] px-2.5 py-1 text-[11px] font-semibold text-[#18754B] hover:bg-[#DEF9EC]"
            >
              Օգտագործել ընթացիկ հասցեն
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-[#6B7280]">
          Telegram և WhatsApp հաղորդագրություններում կկցվի ուղիղ հղում՝{' '}
          <code className="rounded bg-white px-1.5 py-0.5 text-[11px] text-[#0F172A]">
            {(adminBaseUrl || 'https://your-domain.am').replace(/\/+$/, '')}/admin/orders?order=PM-123456
          </code>
        </p>
        <input
          type="url"
          value={adminBaseUrl}
          onChange={(e) => setAdminBaseUrl(e.target.value)}
          placeholder="https://plusminus.am"
          className="mt-3 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Telegram Card */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
                  <Send className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1F2937]">Telegram ծանուցումներ</h3>
                  <p className="text-[11px] text-[#6B7280]">
                    Ակնթարթային հաղորդագրություն և պատվերի ուղիղ կոճակ
                  </p>
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#1F2937]">
                <input
                  type="checkbox"
                  checked={tgEnabled}
                  onChange={(e) => setTgEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#10B981]"
                />
                <span>{tgEnabled ? 'Միացված' : 'Անջատված'}</span>
              </label>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#374151]">Bot Token</label>
                {meta?.telegram.botTokenConfigured && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                    <CheckCircle2 className="h-3 w-3" />
                    Պահպանված է ({meta.telegram.botTokenMask})
                  </span>
                )}
              </div>
              <input
                type="password"
                autoComplete="new-password"
                value={tgBotToken}
                onChange={(e) => setTgBotToken(e.target.value)}
                placeholder={
                  meta?.telegram.botTokenConfigured
                    ? 'Թողեք դատարկ՝ ընթացիկը պահելու համար'
                    : '123456789:AAH...'
                }
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Chat ID (ձեր կամ խմբի ID-ն)
              </label>
              <input
                type="text"
                value={tgChatId}
                onChange={(e) => setTgChatId(e.target.value)}
                placeholder="օր․ 512345678 կամ -1001234567890"
                className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
              />
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-[11px] leading-relaxed text-[#475569]">
              <p className="font-bold text-[#1E293B]">Ինչպե՞ս միացնել (1 րոպե)․</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                <li>
                  Telegram-ում բացեք <strong>@BotFather</strong> → <code>/newbot</code> → պատճենեք
                  Token-ը։
                </li>
                <li>Բացեք ձեր նոր բոտը և սեղմեք <strong>Start</strong>։</li>
                <li>
                  <strong>@userinfobot</strong>-ից վերցրեք ձեր <strong>Chat ID</strong>-ն և տեղադրեք
                  վերևում։
                </li>
              </ol>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={testingChannel !== null}
              onClick={() => void handleTest('telegram')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-4 py-2 text-xs font-bold text-[#0369A1] hover:bg-[#E0F2FE] disabled:opacity-60"
            >
              {testingChannel === 'telegram' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Թեստային հաղորդագրություն Telegram-ին</span>
            </button>
          </div>
        </div>

        {/* WhatsApp Card */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1F2937]">WhatsApp ծանուցումներ</h3>
                  <p className="text-[11px] text-[#6B7280]">
                    Նոր պատվերները միանգամից ձեր WhatsApp-ին՝ ուղիղ հղումով
                  </p>
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#1F2937]">
                <input
                  type="checkbox"
                  checked={waEnabled}
                  onChange={(e) => setWaEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#10B981]"
                />
                <span>{waEnabled ? 'Միացված' : 'Անջատված'}</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWaProvider('callmebot')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  waProvider === 'callmebot'
                    ? 'border-[#10B981] bg-[#ECFDF5] text-[#047857]'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                }`}
              >
                Արագ (CallMeBot)
              </button>
              <button
                type="button"
                onClick={() => setWaProvider('meta')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  waProvider === 'meta'
                    ? 'border-[#10B981] bg-[#ECFDF5] text-[#047857]'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                }`}
              >
                Meta Cloud API
              </button>
            </div>

            {waProvider === 'callmebot' ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Ձեր WhatsApp համարը (միջազգային ֆորմատով)
                  </label>
                  <input
                    type="text"
                    value={waCallmebotPhone}
                    onChange={(e) => setWaCallmebotPhone(e.target.value)}
                    placeholder="+37491000000"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#374151]">CallMeBot API Key</label>
                    {meta?.whatsapp.callmebotApiKeyConfigured && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                        <CheckCircle2 className="h-3 w-3" />
                        Պահպանված է ({meta.whatsapp.callmebotApiKeyMask})
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={waCallmebotApiKey}
                    onChange={(e) => setWaCallmebotApiKey(e.target.value)}
                    placeholder={
                      meta?.whatsapp.callmebotApiKeyConfigured
                        ? 'Թողեք դատարկ՝ ընթացիկը պահելու համար'
                        : 'օր․ 1234567'
                    }
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                  />
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-[11px] leading-relaxed text-[#475569]">
                  <p className="font-bold text-[#1E293B]">Ինչպե՞ս միացնել անձնական WhatsApp-ը․</p>
                  <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                    <li>
                      Կոնտակտներում ավելացրեք <strong>+34 644 71 98 39</strong> (CallMeBot)։
                    </li>
                    <li>
                      WhatsApp-ով ուղարկեք՝ <code>I allow callmebot to send me messages</code>։
                    </li>
                    <li>Պատասխանով կստանաք API Key, տեղադրեք վերևում ու պահպանեք։</li>
                  </ol>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Phone Number ID (Meta Business)
                  </label>
                  <input
                    type="text"
                    value={waPhoneNumberId}
                    onChange={(e) => setWaPhoneNumberId(e.target.value)}
                    placeholder="102938475610293"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#374151]">Access Token</label>
                    {meta?.whatsapp.accessTokenConfigured && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                        <CheckCircle2 className="h-3 w-3" />
                        Պահպանված է ({meta.whatsapp.accessTokenMask})
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={waAccessToken}
                    onChange={(e) => setWaAccessToken(e.target.value)}
                    placeholder={
                      meta?.whatsapp.accessTokenConfigured
                        ? 'Թողեք դատարկ՝ ընթացիկը պահելու համար'
                        : 'EAAG...'
                    }
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Ստացողի WhatsApp համարը
                  </label>
                  <input
                    type="text"
                    value={waRecipientPhone}
                    onChange={(e) => setWaRecipientPhone(e.target.value)}
                    placeholder="37491000000"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={testingChannel !== null}
              onClick={() => void handleTest('whatsapp')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2 text-xs font-bold text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-60"
            >
              {testingChannel === 'whatsapp' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MessageCircle className="h-3.5 w-3.5" />
              )}
              <span>Թեստային հաղորդագրություն WhatsApp-ին</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-[#EFEFF2] pt-4">
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#3BB77E] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#249360] disabled:opacity-60"
        >
          {saving ? 'Պահպանվում է...' : 'Պահպանել ծանուցումները'}
        </button>
      </div>
    </form>
  )
}
