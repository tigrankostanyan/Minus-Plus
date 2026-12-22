import { createFileRoute } from '@tanstack/react-router'
import { ExternalLink, Save } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { AboutCtaSection } from '~/components/admin/aboutPage/AboutCtaSection'
import { AboutHeroSection } from '~/components/admin/aboutPage/AboutHeroSection'
import { AboutMetricsSection } from '~/components/admin/aboutPage/AboutMetricsSection'
import { AboutPhilosophySection } from '~/components/admin/aboutPage/AboutPhilosophySection'
import { useAdminAboutPage } from '~/components/admin/aboutPage/useAdminAboutPage'

export const Route = createFileRoute('/admin/about')({
  component: AdminAboutPage,
})

function AdminAboutPage() {
  const about = useAdminAboutPage()

  return (
    <AdminPageReveal loading={about.loading} label="Բեռնվում են «Մեր մասին» տվյալները...">
      <form onSubmit={about.handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-5 py-3.5 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
          <div>
            <p className="text-sm font-extrabold text-[#1E293B]">«Մեր մասին» էջի կառավարում</p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Բլոկները դասավորված են նույն հերթականությամբ, ինչպես կայքի «Մեր մասին» էջում։
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/about"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Դիտել կայքում</span>
            </a>
            <button
              type="submit"
              disabled={about.saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{about.saving ? 'Պահպանվում է...' : 'Պահպանել փոփոխությունները'}</span>
            </button>
          </div>
        </div>

        <AboutHeroSection
          eyebrow={about.eyebrow}
          onEyebrowChange={about.setEyebrow}
          title={about.title}
          onTitleChange={about.setTitle}
          description={about.description}
          onDescriptionChange={about.setDescription}
          previewHeroImage={about.previewHeroImage}
          hasCustomAboutImage={about.hasCustomAboutImage}
          uploadingImage={about.uploadingImage}
          imageInputRef={about.imageInputRef}
          onImageChange={about.handleImageChange}
          onDeleteImage={about.handleDeleteImage}
        />

        <AboutMetricsSection
          metrics={about.metrics}
          onUpdateMetric={about.updateMetric}
        />

        <AboutPhilosophySection
          philosophyEyebrow={about.philosophyEyebrow}
          onPhilosophyEyebrowChange={about.setPhilosophyEyebrow}
          philosophyTitle={about.philosophyTitle}
          onPhilosophyTitleChange={about.setPhilosophyTitle}
          philosophyDescription={about.philosophyDescription}
          onPhilosophyDescriptionChange={about.setPhilosophyDescription}
          dealCardEyebrow={about.dealCardEyebrow}
          onDealCardEyebrowChange={about.setDealCardEyebrow}
          dealCardTitle={about.dealCardTitle}
          onDealCardTitleChange={about.setDealCardTitle}
          principles={about.principles}
          onUpdatePrinciple={about.updatePrinciple}
        />

        <AboutCtaSection
          ctaBadge={about.ctaBadge}
          onCtaBadgeChange={about.setCtaBadge}
          ctaTitle={about.ctaTitle}
          onCtaTitleChange={about.setCtaTitle}
          ctaDescription={about.ctaDescription}
          onCtaDescriptionChange={about.setCtaDescription}
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={about.saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{about.saving ? 'Պահպանվում է...' : 'Պահպանել փոփոխությունները'}</span>
          </button>
        </div>
      </form>
    </AdminPageReveal>
  )
}
