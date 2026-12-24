import { CheckCircle2, Loader2, MessageCircle } from 'lucide-react'
import type { AdminNotificationSettings } from '~/services/adminApi'

interface WhatsAppChannelCardProps {
  meta: AdminNotificationSettings['whatsapp'] | undefined
  enabled: boolean
  onEnabledChange: (value: boolean) => void
  provider: 'callmebot' | 'meta'
  onProviderChange: (value: 'callmebot' | 'meta') => void
  callmebotPhone: string
  onCallmebotPhoneChange: (value: string) => void
  callmebotApiKey: string
  onCallmebotApiKeyChange: (value: string) => void
  phoneNumberId: string
  onPhoneNumberIdChange: (value: string) => void
  accessToken: string
  onAccessTokenChange: (value: string) => void
  recipientPhone: string
  onRecipientPhoneChange: (value: string) => void
  testingChannel: 'telegram' | 'whatsapp' | null
  onTest: () => void
}

export function WhatsAppChannelCard({
  meta,
  enabled,
  onEnabledChange,
  provider,
  onProviderChange,
  callmebotPhone,
  onCallmebotPhoneChange,
  callmebotApiKey,
  onCallmebotApiKeyChange,
  phoneNumberId,
  onPhoneNumberIdChange,
  accessToken,
  onAccessTokenChange,
  recipientPhone,
  onRecipientPhoneChange,
  testingChannel,
  onTest,
}: WhatsAppChannelCardProps) {
  return (
    <div className="flex flex-col justify-between space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D]">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1A2433]">WhatsApp ծանուցումներ</h3>
              <p className="text-[11px] text-[#6B7280]">
                Նոր պատվերները միանգամից ձեր WhatsApp-ին՝ ուղիղ հղումով
              </p>
            </div>
          </div>

          <label htmlFor="wa-enabled" className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#1A2433]">
            <input
              id="wa-enabled"
              name="whatsappEnabled"
              type="checkbox"
              checked={enabled}
              onChange={(e) => onEnabledChange(e.target.checked)}
              className="h-4 w-4 accent-[#10B468]"
            />
            <span>{enabled ? 'Միացված' : 'Անջատված'}</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onProviderChange('callmebot')}
            className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              provider === 'callmebot'
                ? 'border-[#10B468] bg-[#E6FCF1] text-[#047857]'
                : 'border-[#E5E7EB] bg-white text-[#4B5563]'
            }`}
          >
            Արագ (CallMeBot)
          </button>
          <button
            type="button"
            onClick={() => onProviderChange('meta')}
            className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              provider === 'meta'
                ? 'border-[#10B468] bg-[#E6FCF1] text-[#047857]'
                : 'border-[#E5E7EB] bg-white text-[#4B5563]'
            }`}
          >
            Meta Cloud API
          </button>
        </div>

        {provider === 'callmebot' ? (
          <>
            <div>
              <label htmlFor="wa-callmebot-phone" className="mb-1 block text-xs font-semibold text-[#374151]">
                Ձեր WhatsApp համարը (միջազգային ֆորմատով)
              </label>
              <input
                id="wa-callmebot-phone"
                name="whatsappCallmebotPhone"
                type="text"
                value={callmebotPhone}
                onChange={(e) => onCallmebotPhoneChange(e.target.value)}
                placeholder="+37491000000"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="wa-callmebot-key" className="text-xs font-semibold text-[#374151]">CallMeBot API Key</label>
                {meta?.callmebotApiKeyConfigured && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E9F5A]">
                    <CheckCircle2 className="h-3 w-3" />
                    Պահպանված է ({meta.callmebotApiKeyMask})
                  </span>
                )}
              </div>
              <input
                id="wa-callmebot-key"
                name="whatsappCallmebotApiKey"
                type="password"
                autoComplete="new-password"
                value={callmebotApiKey}
                onChange={(e) => onCallmebotApiKeyChange(e.target.value)}
                placeholder={
                  meta?.callmebotApiKeyConfigured
                    ? 'Թողեք դատարկ՝ ընթացիկը պահելու համար'
                    : 'օր․ 1234567'
                }
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
              />
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 text-[11px] leading-relaxed text-[#475569]">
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
              <label htmlFor="wa-phone-number-id" className="mb-1 block text-xs font-semibold text-[#374151]">
                Phone Number ID (Meta Business)
              </label>
              <input
                id="wa-phone-number-id"
                name="whatsappPhoneNumberId"
                type="text"
                value={phoneNumberId}
                onChange={(e) => onPhoneNumberIdChange(e.target.value)}
                placeholder="102938475610293"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="wa-access-token" className="text-xs font-semibold text-[#374151]">Access Token</label>
                {meta?.accessTokenConfigured && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E9F5A]">
                    <CheckCircle2 className="h-3 w-3" />
                    Պահպանված է ({meta.accessTokenMask})
                  </span>
                )}
              </div>
              <input
                id="wa-access-token"
                name="whatsappAccessToken"
                type="password"
                autoComplete="new-password"
                value={accessToken}
                onChange={(e) => onAccessTokenChange(e.target.value)}
                placeholder={
                  meta?.accessTokenConfigured
                    ? 'Թողեք դատարկ՝ ընթացիկը պահելու համար'
                    : 'EAAG...'
                }
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
              />
            </div>
            <div>
              <label htmlFor="wa-recipient-phone" className="mb-1 block text-xs font-semibold text-[#374151]">
                Ստացողի WhatsApp համարը
              </label>
              <input
                id="wa-recipient-phone"
                name="whatsappRecipientPhone"
                type="text"
                value={recipientPhone}
                onChange={(e) => onRecipientPhoneChange(e.target.value)}
                placeholder="37491000000"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
              />
            </div>
          </>
        )}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          disabled={testingChannel !== null}
          onClick={onTest}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2 text-xs font-bold text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-60"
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
  )
}
