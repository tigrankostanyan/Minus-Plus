interface ContactInfoCardProps {
  companyName: string
  onCompanyNameChange: (value: string) => void
  phone: string
  onPhoneChange: (value: string) => void
  email: string
  onEmailChange: (value: string) => void
  workingHours: string
  onWorkingHoursChange: (value: string) => void
  address: string
  onAddressChange: (value: string) => void
  mapIframe: string
  onMapIframeChange: (value: string) => void
}

export function ContactInfoCard({
  companyName,
  onCompanyNameChange,
  phone,
  onPhoneChange,
  email,
  onEmailChange,
  workingHours,
  onWorkingHoursChange,
  address,
  onAddressChange,
  mapIframe,
  onMapIframeChange,
}: ContactInfoCardProps) {
  return (
    <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <h3 className="text-sm font-bold text-[#1A2433]">Հիմնական կոնտակտներ</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#374151]">
            Խանութի անվանում *
          </label>
          <input
            type="text"
            required
            value={companyName}
            onChange={(e) => onCompanyNameChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#374151]">
            Հեռախոսահամար *
          </label>
          <input
            type="text"
            required
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#374151]">
            Էլ․ հասցե *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#374151]">
            Աշխատանքային ժամեր
          </label>
          <input
            type="text"
            value={workingHours}
            onChange={(e) => onWorkingHoursChange(e.target.value)}
            placeholder="09:00 - 23:00"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[#374151]">
            Հասցե *
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => onAddressChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[#374151]">
            Քարտեզի հղում (Google Maps / OpenStreetMap)
          </label>
          <input
            type="url"
            value={mapIframe}
            onChange={(e) => onMapIframeChange(e.target.value)}
            placeholder="https://www.google.com/maps?q=40.6175,43.965"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Տեղադրեք Google Maps կամ OpenStreetMap Embed https:// հղումը․ այն ավտոմատ կցուցադրվի «Կոնտակտներ» էջում։
          </p>
        </div>
      </div>
    </div>
  )
}
