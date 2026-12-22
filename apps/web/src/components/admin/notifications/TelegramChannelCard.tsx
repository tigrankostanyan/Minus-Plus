import { CheckCircle2, Loader2, Send } from 'lucide-react'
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
}: TelegramChannelCardProps) {
  return (
    <div className="flex flex-col justify-between space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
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

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#1A2433]">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => onEnabledChange(e.target.checked)}
              className="h-4 w-4 accent-[#10B468]"
            />
            <span>{enabled ? 'Միացված' : 'Անջատված'}</span>
          </label>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#374151]">Bot Token</label>
            {meta?.botTokenConfigured && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E9F5A]">
                <CheckCircle2 className="h-3 w-3" />
                Պահպանված է ({meta.botTokenMask})
              </span>
            )}
          </div>
          <input
            type="password"
            autoComplete="new-password"
            value={botToken}
            onChange={(e) => onBotTokenChange(e.target.value)}
            placeholder={
              meta?.botTokenConfigured
                ? 'Թողեք դատարկ՝ ընթացիկը պահելու համար'
                : '123456789:AAH...'
            }
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#374151]">
            Chat ID (ձեր կամ խմբի ID-ն)
          </label>
          <input
            type="text"
            value={chatId}
            onChange={(e) => onChatIdChange(e.target.value)}
            placeholder="օր․ 512345678 կամ -1001234567890"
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

      <div className="flex justify-end pt-2">
        <button
          type="button"
          disabled={testingChannel !== null}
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
