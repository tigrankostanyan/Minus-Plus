import { createFileRoute } from '@tanstack/react-router'
import { ExternalLink, Save } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { ContactInfoCard } from '~/components/admin/contactPage/ContactInfoCard'
import { DeliveryAndSocialCard } from '~/components/admin/contactPage/DeliveryAndSocialCard'
import { DeliveryFaqManager } from '~/components/admin/contactPage/DeliveryFaqManager'
import { DeliveryImagesSection } from '~/components/admin/contactPage/DeliveryImagesSection'
import { useAdminContactPage } from '~/components/admin/contactPage/useAdminContactPage'

export const Route = createFileRoute('/admin/contact')({
  component: AdminContactPage,
})

function AdminContactPage() {
  const contact = useAdminContactPage()

  return (
    <AdminPageReveal loading={contact.loading} label="Բեռնվում են կոնտակտային տվյալները…">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-5 py-3.5 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
          <div>
            <p className="text-sm font-extrabold text-[#1E293B]">
              «Կոնտակտ և առաքում» էջերի կառավարում
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Կոնտակտային տվյալներ, «Առաքում» էջի 2 նկարները և հաճախ տրվող հարցերը։
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/delivery"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>«Առաքում» էջ</span>
            </a>
            <a
              href="/contact"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>«Կոնտակտ» էջ</span>
            </a>
          </div>
        </div>

        <form
          onSubmit={contact.handleSaveContact}
          className="space-y-5 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6"
        >
          <div className="flex items-center gap-2.5 border-b border-[#EEF2F0] pb-3">
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#E7FCF2] px-1.5 text-[11px] font-extrabold text-[#0E9F5A]">
              1
            </span>
            <h3 className="text-sm font-bold text-[#1A2433]">
              Կոնտակտային տվյալներ և առաքման պայմաններ
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <ContactInfoCard
              companyName={contact.companyName}
              onCompanyNameChange={contact.setCompanyName}
              phone={contact.phone}
              onPhoneChange={contact.setPhone}
              email={contact.email}
              onEmailChange={contact.setEmail}
              workingHours={contact.workingHours}
              onWorkingHoursChange={contact.setWorkingHours}
              address={contact.address}
              onAddressChange={contact.setAddress}
              storeLat={contact.storeLat}
              storeLng={contact.storeLng}
              onStoreLocationChange={contact.handleStoreLocationChange}
            />

            <DeliveryAndSocialCard
              freeDeliveryThreshold={contact.freeDeliveryThreshold}
              onFreeDeliveryThresholdChange={contact.setFreeDeliveryThreshold}
              freeDeliveryMaxKm={contact.freeDeliveryMaxKm}
              onFreeDeliveryMaxKmChange={contact.setFreeDeliveryMaxKm}
              maxDeliveryDistanceKm={contact.maxDeliveryDistanceKm}
              onMaxDeliveryDistanceKmChange={contact.setMaxDeliveryDistanceKm}
              deliveryFeePerKm={contact.deliveryFeePerKm}
              onDeliveryFeePerKmChange={contact.setDeliveryFeePerKm}
              deliveryDuration={contact.deliveryDuration}
              onDeliveryDurationChange={contact.setDeliveryDuration}
              address={contact.address}
              storeLat={contact.storeLat}
              storeLng={contact.storeLng}
              facebook={contact.facebook}
              onFacebookChange={contact.setFacebook}
              instagram={contact.instagram}
              onInstagramChange={contact.setInstagram}
              whatsapp={contact.whatsapp}
              onWhatsappChange={contact.setWhatsapp}
              telegram={contact.telegram}
              onTelegramChange={contact.setTelegram}
            />
          </div>

          <div className="flex justify-end border-t border-[#E5E7EB] pt-4">
            <button
              type="submit"
              disabled={contact.saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{contact.saving ? 'Պահպանվում է…' : 'Պահպանել կոնտակտները'}</span>
            </button>
          </div>
        </form>

        <DeliveryImagesSection
          siteImages={contact.siteImages}
          customImageSlots={contact.customImageSlots}
          uploadingSlot={contact.uploadingSlot}
          onSiteImageFileChange={contact.handleSiteImageFileChange}
          onDeleteSiteImage={contact.handleDeleteSiteImage}
        />

        <DeliveryFaqManager />
      </div>
    </AdminPageReveal>
  )
}
