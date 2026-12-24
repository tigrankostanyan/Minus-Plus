import { Globe, Loader2 } from 'lucide-react'
import { TelegramChannelCard } from './notifications/TelegramChannelCard'
import { WhatsAppChannelCard } from './notifications/WhatsAppChannelCard'
import { useNotificationSettingsForm } from './notifications/useNotificationSettingsForm'

export function AdminNotificationsIntegrationCard({
  mode = 'all',
}: {
  mode?: 'all' | 'telegram'
}) {
  const form = useNotificationSettingsForm()
  const isTelegramOnly = mode === 'telegram'

  if (form.loading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
      </div>
    )
  }

  return (
    <form onSubmit={form.handleSave} className="space-y-5">
      {isTelegramOnly && (
        <div>
          <h2 className="text-base font-extrabold text-[#1A2433]">
            Telegram պատվերների ծանուցումներ
          </h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            Միացրեք ձեր Telegram բոտը, որպեսզի բոլոր նոր պատվերների ամփոփումը միանգամից գա ձեզ կամ ձեր աշխատանքային խմբին։
          </p>
        </div>
      )}

      <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#10B468]" />
            <label htmlFor="admin-base-url" className="text-sm font-bold text-[#1A2433]">
              Կայքի հղում (պատվերների ուղիղ հղման համար)
            </label>
          </div>
          {typeof window !== 'undefined' && (
            <button
              type="button"
              onClick={() => form.setAdminBaseUrl(window.location.origin)}
              className="rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-2.5 py-1 text-[11px] font-semibold text-[#0E9F5A] hover:bg-[#E6FCF1]"
            >
              Օգտագործել ընթացիկ հասցեն
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-[#6B7280]">
          {isTelegramOnly ? 'Telegram' : 'Telegram և WhatsApp'} հաղորդագրություններում կկցվի ուղիղ հղում՝{' '}
          <code className="rounded bg-white px-1.5 py-0.5 text-[11px] text-[#1A2433]">
            {(form.adminBaseUrl || 'https://your-domain.am').replace(/\/+$/, '')}
            /admin/orders?order=PM-123456
          </code>
        </p>
        <input
          id="admin-base-url"
          name="adminBaseUrl"
          type="url"
          value={form.adminBaseUrl}
          onChange={(e) => form.setAdminBaseUrl(e.target.value)}
          placeholder="https://plusminus.am"
          className="mt-3 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
        />
      </div>

      <div className={isTelegramOnly ? 'grid grid-cols-1 gap-6' : 'grid grid-cols-1 gap-6 xl:grid-cols-2'}>
        <TelegramChannelCard
          meta={form.meta?.telegram}
          enabled={form.tgEnabled}
          onEnabledChange={form.setTgEnabled}
          botToken={form.tgBotToken}
          onBotTokenChange={form.setTgBotToken}
          chatId={form.tgChatId}
          onChatIdChange={form.setTgChatId}
          testingChannel={form.testingChannel}
          onTest={() => void form.handleTest('telegram')}
          clearingToken={form.clearingTelegramToken}
          onClearToken={() => void form.handleClearTelegramToken()}
        />

        {!isTelegramOnly && (
          <WhatsAppChannelCard
            meta={form.meta?.whatsapp}
            enabled={form.waEnabled}
            onEnabledChange={form.setWaEnabled}
            provider={form.waProvider}
            onProviderChange={form.setWaProvider}
            callmebotPhone={form.waCallmebotPhone}
            onCallmebotPhoneChange={form.setWaCallmebotPhone}
            callmebotApiKey={form.waCallmebotApiKey}
            onCallmebotApiKeyChange={form.setWaCallmebotApiKey}
            phoneNumberId={form.waPhoneNumberId}
            onPhoneNumberIdChange={form.setWaPhoneNumberId}
            accessToken={form.waAccessToken}
            onAccessTokenChange={form.setWaAccessToken}
            recipientPhone={form.waRecipientPhone}
            onRecipientPhoneChange={form.setWaRecipientPhone}
            testingChannel={form.testingChannel}
            onTest={() => void form.handleTest('whatsapp')}
          />
        )}
      </div>

      <div className="flex justify-end border-t border-[#E5E7EB] pt-4">
        <button
          type="submit"
          disabled={form.saving}
          className="rounded-lg bg-[#10B468] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
        >
          {form.saving
            ? 'Պահպանվում է…'
            : isTelegramOnly
              ? 'Պահպանել Telegram կարգավորումները'
              : 'Պահպանել ծանուցումները'}
        </button>
      </div>
    </form>
  )
}
