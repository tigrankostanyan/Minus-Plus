import { createFileRoute } from '@tanstack/react-router'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { ContactInfoCard } from '~/components/admin/contactPage/ContactInfoCard'
import { DeliveryAndSocialCard } from '~/components/admin/contactPage/DeliveryAndSocialCard'
import { SiteMediaSection } from '~/components/admin/contactPage/SiteMediaSection'
import { useAdminContactPage } from '~/components/admin/contactPage/useAdminContactPage'

export const Route = createFileRoute('/admin/contact')({
  component: AdminContactPage,
})

function AdminContactPage() {
  const contact = useAdminContactPage()

  return (
    <AdminPageReveal loading={contact.loading} label="Բեռնվում են կոնտակտային տվյալները...">
      <div className="space-y-6 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
        <SiteMediaSection
          siteLogoUrl={contact.siteLogoUrl}
          logoFailed={contact.logoFailed}
          onLogoError={() => contact.setLogoFailed(true)}
          logoInputRef={contact.logoInputRef}
          uploadingLogo={contact.uploadingLogo}
          hasCustomLogoFile={contact.hasCustomLogoFile}
          onLogoFileChange={contact.handleLogoFileChange}
          onDeleteLogo={contact.handleDeleteLogo}
          siteImages={contact.siteImages}
          customImageSlots={contact.customImageSlots}
          uploadingSlot={contact.uploadingSlot}
          onSiteImageFileChange={contact.handleSiteImageFileChange}
          onDeleteSiteImage={contact.handleDeleteSiteImage}
        />

        <form onSubmit={contact.handleSaveContact} className="space-y-6">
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
              mapIframe={contact.mapIframe}
              onMapIframeChange={contact.setMapIframe}
            />

            <DeliveryAndSocialCard
              freeDeliveryThreshold={contact.freeDeliveryThreshold}
              onFreeDeliveryThresholdChange={contact.setFreeDeliveryThreshold}
              deliveryFee={contact.deliveryFee}
              onDeliveryFeeChange={contact.setDeliveryFee}
              defaultDistrict={contact.defaultDistrict}
              onDefaultDistrictChange={contact.setDefaultDistrict}
              deliveryDuration={contact.deliveryDuration}
              onDeliveryDurationChange={contact.setDeliveryDuration}
              districts={contact.districts}
              newDistrict={contact.newDistrict}
              onNewDistrictChange={contact.setNewDistrict}
              onAddDistrict={contact.addDistrict}
              onRemoveDistrict={contact.removeDistrict}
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
              className="rounded-lg bg-[#10B468] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              {contact.saving ? 'Պահպանվում է...' : 'Պահպանել կոնտակտները'}
            </button>
          </div>
        </form>
      </div>
    </AdminPageReveal>
  )
}
