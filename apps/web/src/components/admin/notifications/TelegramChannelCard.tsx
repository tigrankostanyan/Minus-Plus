import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Pencil, Send } from 'lucide-react'
import type { AdminNotificationSettings } from '~/services/adminApi'

interface TelegramChannelCardProps {
  meta: AdminNotificationSettings['telegram'] | undefined
  enabled: boolean
  onEnabledChange: (value: boolean) => void
  botToken: string
  onBotTokenChange: (value: string) => void
  chatId: string
  onChatIdChange: (value: string) => void
  testingChannel: 'telegram' | 'whatsapp' | null
  onTest: () => void
  clearingToken?: boolean
  onClearToken?: () => void
}

export function TelegramChannelCard({
  meta,
  enabled,
  onEnabledChange,
  botToken,
  onBotTokenChange,
  chatId,
  onChatIdChange,
  testingChannel,
  onTest,
  clearingToken = false,
  onClearToken,
}: TelegramChannelCardProps) {
  const isTokenSaved = Boolean(meta?.botTokenConfigured)
  const [editingToken, setEditingToken] = useState(false)

  useEffect(() => {
    if (isTokenSaved && !botToken) {
      setEditingToken(false)
    }
  }, [isTokenSaved, botToken])

  const showSavedTokenBanner = isTokenSaved && !editingToken && !botToken
  const showDisabledWarning = !enabled && isTokenSaved && Boolean(chatId.trim())

  return (
    <div className="flex flex-col justify-between space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0284C7]">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1A2433]">Telegram ծանուցումներ</h3>
              <p className="text-[11px] text-[#6B7280]">
                Ակնթարթային հաղորդագրություն և պատվերի ուղիղ կոճակ
              </p>
            </div>
          </div>

          <label
            htmlFor="tg-enabled"
            className="inline-flex cursor-pointer select-none items-center gap-2.5 text-xs font-bold text-[#1A2433]"
          >
            <span className={enabled ? 'text-[#0E9F5A]' : 'text-[#64748B]'}>
              {enabled ? 'Միացված է' : 'Անջատված է'}
            </span>
            <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
              <input
                id="tg-enabled"
                name="telegramEnabled"
                type="checkbox"
                checked={enabled}
                onChange={(e) => onEnabledChange(e.target.checked)}
                className="peer sr-only"
              />
              <span className="h-6 w-11 rounded-full bg-[#CBD5E1] transition-colors peer-checked:bg-[#10B468] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#10B468]" />
              <span className="pointer-events-none absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform peer-checked:translate-x-5" />
            </span>
          </label>
        </div>

        {showDisabledWarning && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Բոտը միացված է, բայց պատվերների ծանուցումներն <strong>անջատված են</strong>։ Միացրեք վերևի անջատիչը և սեղմեք «Պահպանել», որ նոր պատվերները գան Telegram։
            </span>
          </div>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            {showSavedTokenBanner ? (
              <span className="text-xs font-semibold text-[#374151]">Bot Token</span>
            ) : (
              <label htmlFor="tg-bot-token" className="text-xs font-semibold text-[#374151]">
                Bot Token
              </label>
            )}
            {isTokenSaved && !showSavedTokenBanner && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E9F5A]">
                <CheckCircle2 className="h-3 w-3" />
                Ընթացիկը՝ {meta?.botTokenMask}
              </span>
            )}
          </div>

          {showSavedTokenBanner ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3.5 py-2.5">
              <div className="inline-flex min-w-0 items-center gap-2 text-xs font-bold text-[#0E9F5A]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Պահպանված է</span>
                <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-[#1A2433]">
                  {meta?.botTokenMask}
                </code>
              </div>
              <button
                type="button"
                onClick={() => setEditingToken(true)}
                className="inline-flex items-center gap-1 rounded-md border border-[#A8EDCC] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0E9F5A] hover:bg-[#E6FCF1]"
              >
                <Pencil className="h-3 w-3" />
                <span>Փոխել token-ը</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                id="tg-bot-token"
                name="telegramBotToken"
                type="text"
                autoComplete="off"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                value={botToken}
                onChange={(e) => onBotTokenChange(e.target.value)}
                placeholder={
                  isTokenSaved
                    ? 'Մուտքագրեք նոր token-ը'
                    : '123456789:AAH...'
                }
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#10B468]"
              />
              {isTokenSaved && (
                <button
                  type="button"
                  onClick={() => {
                    onBotTokenChange('')
                    setEditingToken(false)
                  }}
                  className="shrink-0 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9]"
                >
                  Չեղարկել
                </button>
              )}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="tg-chat-id" className="mb-1 block text-xs font-semibold text-[#374151]">
            Chat ID (մեկ կամ մի քանի՝ ստորակետով բաժանված)
          </label>
          <input
            id="tg-chat-id"
            name="telegramChatId"
            type="text"
            autoComplete="off"
            value={chatId}
            onChange={(e) => onChatIdChange(e.target.value)}
            placeholder="օր․ 512345678 կամ -1001234567890 (մի քանիսի դեպքում՝ id1, id2)"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 text-[11px] leading-relaxed text-[#475569]">
          <p className="font-bold text-[#1E293B]">Ինչպե՞ս միացնել (1 րոպե)․</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">
            <li>
              Telegram-ում բացեք <strong>@BotFather</strong> → <code>/newbot</code> → պատճենեք
              Token-ը։
            </li>
            <li>
              Բացեք ձեր նոր բոտը և սեղմեք <strong>Start</strong>։
            </li>
            <li>
              <strong>@userinfobot</strong>-ից վերցրեք ձեր <strong>Chat ID</strong>-ն և տեղադրեք
              վերևում։
            </li>
          </ol>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
        {isTokenSaved && onClearToken && (
          <button
            type="button"
            disabled={clearingToken || testingChannel !== null}
            onClick={onClearToken}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
          >
            {clearingToken && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Մաքրել / փոխել բոտը</span>
          </button>
        )}
        <button
          type="button"
          disabled={testingChannel !== null || clearingToken}
          onClick={onTest}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-4 py-2 text-xs font-bold text-[#0369A1] hover:bg-[#E0F2FE] disabled:opacity-60"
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
  )
}
