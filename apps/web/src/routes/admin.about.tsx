import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
} from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { useToastActions } from '~/context/ToastContext'
import { validateImageFile } from '~/utils/imageFile'
import { getAboutImageUrl } from '~/lib/media'
import {
  deleteAboutImage,
  getAboutSettings,
  updateAboutSettings,
} from '~/services/adminApi'
import type { AboutMetricItem, AboutPageContent, AboutPrincipleItem } from '~/types/shop'

export const Route = createFileRoute('/admin/about')({
  component: AdminAboutPage,
})

const HERO_PRODUCE_IMAGE =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=85'

const DEAL_CARD_IMAGE =
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=240&q=80'

const DEFAULT_METRICS: AboutMetricItem[] = [
  {
    eyebrow: 'ՏԵՍԱԿԱՆԻ',
    value: '2,500',
    suffix: '+',
    description:
      'Ամենօրյա թարմ մթերքներ՝ կաթնամթերքից ու մսամթերքից մինչև օրգանական միրգ և բանջարեղեն։',
  },
  {
    eyebrow: 'ԱՆՎՃԱՐ ԱՌԱՔՈՒՄ',
    value: '10,000',
    suffix: ' ֏',
    description:
      'Անվճար առաքում՝ 10,000 ֏ և ավելի արժեքով պատվերների դեպքում՝ Արթիկում և հարակից համայնքներում։',
  },
  {
    eyebrow: 'ԱՇԽԱՏԱՆՔԱՅԻՆ ԺԱՄԵՐ',
    value: '09:00–23:00',
    suffix: '',
    description:
      'Ամենօրյա աջակցություն և պատվերների ճշգրիտ հավաքագրում՝ մեր թիմի անմիջական վերահսկողությամբ։',
  },
]

const DEFAULT_PRINCIPLES: AboutPrincipleItem[] = [
  {
    number: '01',
    title: 'Առցանց գնումներ',
    description:
      'Մեր կայքի միջոցով կարող եք ծանոթանալ առաջարկվող ապրանքատեսականուն և կատարել գնումներ՝ առանց խանութ այցելելու անհրաժեշտության։',
  },
  {
    number: '02',
    title: 'Առաքման ծառայություն',
    description:
      'Կազմակերպում ենք պատվերների առաքում՝ ապահովելով ապրանքների հասանելիությունը հաճախորդի համար հարմար պայմաններով։',
  },
  {
    number: '03',
    title: 'Անհատական պատվերներ',
    description:
      'Եթե փնտրում եք ապրանք, որը տվյալ պահին ներկայացված չէ մեր կայքում, կարող եք դիմել մեզ։ Մենք պատրաստ ենք կազմակերպել Ձեր նախընտրած ապրանքի ձեռքբերումը։',
  },
  {
    number: '04',
    title: 'Պատվերի ստացում խանութից',
    description:
      'Ձեր պատվիրած ապրանքը կարող եք ստանալ մեր խանութից՝ Ձեզ հարմար ցանկացած ժամի՝ նախապես համաձայնեցնելով պատվերի պատրաստ լինելը և ստացման պայմանները։',
  },
]

const DEFAULT_STORY_DESCRIPTION = [
  'PlusMinus.am-ը ժամանակակից առցանց առևտրային հարթակ է, որի գործունեության հիմքում մատչելի, հասանելի և հարմարավետ գնումների կազմակերպումն է։',
  'Մեր նպատակն է սպառողներին առաջարկել ապրանքների ձեռքբերման պարզ և արդյունավետ հնարավորություն՝ համադրելով մատչելի գները, սպասարկման որակը և հաճախորդների կարիքներին համապատասխանող ծառայությունները։',
  'PlusMinus ընկերությունը հանդիսանում է մի շարք ընկերությունների պաշտոնական ներկայացուցիչը Արթիկ համայնքում։ Պաշտոնական համագործակցության և անմիջական ներկայացուցչության շնորհիվ մենք հնարավորություն ունենք մեր հաճախորդներին առաջարկելու ապրանքների առավել մատչելի գներ՝ բացառելով ավելորդ միջնորդավորված օղակները և ապահովելով շահավետ գնումների պայմաններ։',
].join('\n\n')

const INPUT_CLASS =
  'w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468]'

const LABEL_CLASS = 'mb-1 block text-xs font-semibold text-[#475569]'

function SectionTag({ number, title }: { number: string; title: string }) {
  return (
    <div className="mb-5 flex items-center gap-2 border-b border-[#EEF2F0] pb-2.5">
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#E7FCF2] px-1.5 text-[11px] font-extrabold text-[#0E9F5A]">
        {number}
      </span>
      <span className="text-xs font-bold tracking-wide text-[#334155]">{title}</span>
    </div>
  )
}

function AdminAboutPage() {
  const router = useRouter()
  const { showToast } = useToastActions()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Hero image state
  const [aboutImageUrl, setAboutImageUrl] = useState<string | null>(null)
  const [hasCustomAboutImage, setHasCustomAboutImage] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)

  // Text & structured content state
  const [eyebrow, setEyebrow] = useState('Մեր մասին')
  const [title, setTitle] = useState('PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։')
  const [description, setDescription] = useState(DEFAULT_STORY_DESCRIPTION)
  const [metrics, setMetrics] = useState<AboutMetricItem[]>(DEFAULT_METRICS)
  const [philosophyEyebrow, setPhilosophyEyebrow] = useState('Սպասարկման տարբերակներ')
  const [philosophyTitle, setPhilosophyTitle] = useState('Ինչո՞ւ են ընտրում PlusMinus-ը')
  const [philosophyDescription, setPhilosophyDescription] = useState(
    'Մենք կարևորում ենք ոչ միայն ապրանքների առաջարկը, այլև դրանց ձեռքբերման գործընթացի հարմարավետությունը։ Այդ նպատակով մեր հաճախորդներին առաջարկում ենք սպասարկման մի քանի տարբերակ՝',
  )
  const [dealCardEyebrow, setDealCardEyebrow] = useState('Օրվա հատուկ առաջարկ')
  const [dealCardTitle, setDealCardTitle] = useState('Մինչև 50% զեղչ առաջին պատվերի դեպքում')
  const [principles, setPrinciples] = useState<AboutPrincipleItem[]>(DEFAULT_PRINCIPLES)
  const [ctaBadge, setCtaBadge] = useState('Մեր սկզբունքները և նպատակը')
  const [ctaTitle, setCtaTitle] = useState(
    'PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։',
  )
  const [ctaDescription, setCtaDescription] = useState(
    'Մենք հետևողական ենք մեր գործունեության հիմնական սկզբունքներին՝ մատչելի գներ, պատասխանատու սպասարկում, հաճախորդի պահանջների նկատմամբ անհատական մոտեցում և համագործակցության վստահելի պայմաններ։ PlusMinus-ի նպատակն է ձևավորել առևտրի ժամանակակից մշակույթ, որտեղ գնումների հասանելիությունը, ժամանակի խնայողությունն ու մատչելիությունը դառնում են առաջնահերթություն։',
  )

  const buildContentPayload = (): AboutPageContent => ({
    eyebrow: eyebrow.trim(),
    metrics: metrics.map((m) => ({
      eyebrow: m.eyebrow.trim(),
      value: m.value.trim(),
      suffix: m.suffix,
      description: m.description.trim(),
    })),
    philosophyEyebrow: philosophyEyebrow.trim(),
    philosophyTitle: philosophyTitle.trim(),
    philosophyDescription: philosophyDescription.trim(),
    dealCardEyebrow: dealCardEyebrow.trim(),
    dealCardTitle: dealCardTitle.trim(),
    principles: principles.map((p) => ({
      number: p.number.trim(),
      title: p.title.trim(),
      description: p.description.trim(),
    })),
    ctaBadge: ctaBadge.trim(),
    ctaTitle: ctaTitle.trim(),
    ctaDescription: ctaDescription.trim(),
  })

  const loadAbout = useCallback(async () => {
    setLoading(true)
    try {
      const about = await getAboutSettings()
      if (about) {
        if (about.title) setTitle(about.title)
        if (about.description) setDescription(about.description)
        setAboutImageUrl(getAboutImageUrl(about))
        setHasCustomAboutImage(
          Boolean(about.files?.some((f) => f.name_used === 'about_img')),
        )
        const c = about.content
        if (c) {
          if (c.eyebrow) setEyebrow(c.eyebrow)
          if (c.metrics && c.metrics.length > 0) {
            setMetrics(
              DEFAULT_METRICS.map((def, idx) => ({
                eyebrow: c.metrics?.[idx]?.eyebrow ?? def.eyebrow,
                value: c.metrics?.[idx]?.value ?? def.value,
                suffix: c.metrics?.[idx]?.suffix ?? def.suffix,
                description: c.metrics?.[idx]?.description ?? def.description,
              })),
            )
          }
          if (c.philosophyEyebrow) setPhilosophyEyebrow(c.philosophyEyebrow)
          if (c.philosophyTitle) setPhilosophyTitle(c.philosophyTitle)
          if (c.philosophyDescription) setPhilosophyDescription(c.philosophyDescription)
          if (c.dealCardEyebrow !== undefined) setDealCardEyebrow(c.dealCardEyebrow)
          if (c.dealCardTitle !== undefined) setDealCardTitle(c.dealCardTitle)
          if (c.principles && c.principles.length > 0) {
            setPrinciples(
              DEFAULT_PRINCIPLES.map((def, idx) => ({
                number: c.principles?.[idx]?.number ?? def.number,
                title: c.principles?.[idx]?.title ?? def.title,
                description: c.principles?.[idx]?.description ?? def.description,
              })),
            )
          }
          if (c.ctaBadge) setCtaBadge(c.ctaBadge)
          if (c.ctaTitle) setCtaTitle(c.ctaTitle)
          if (c.ctaDescription !== undefined) setCtaDescription(c.ctaDescription)
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Տվյալների բեռնման սխալ', 'Սխալ')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadAbout()
  }, [loadAbout])

  const updateMetric = (idx: number, patch: Partial<AboutMetricItem>) => {
    setMetrics((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)))
  }

  const updatePrinciple = (idx: number, patch: Partial<AboutPrincipleItem>) => {
    setPrinciples((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
  }

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || uploadingImage) return
    const fileProblem = validateImageFile(file)
    if (fileProblem) {
      showToast(fileProblem, 'Սխալ')
      return
    }
    setUploadingImage(true)
    try {
      const updated = await updateAboutSettings({
        title: title.trim(),
        description: description.trim(),
        content: buildContentPayload(),
        image: file,
      })
      setAboutImageUrl(getAboutImageUrl(updated))
      setHasCustomAboutImage(
        Boolean(updated.files?.some((f) => f.name_used === 'about_img')),
      )
      void router.invalidate()
      showToast('«Մեր մասին» էջի նկարը հաջողությամբ թարմացվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը թարմացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingImage(false)
    }
  }

  const handleDeleteImage = async () => {
    if (uploadingImage) return
    setUploadingImage(true)
    try {
      await deleteAboutImage()
      setAboutImageUrl(null)
      setHasCustomAboutImage(false)
      void router.invalidate()
      showToast('Նկարը հեռացվեց․ ցուցադրվում է լռելյայն նկարը')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը հեռացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingImage(false)
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await updateAboutSettings({
        title: title.trim(),
        description: description.trim(),
        content: buildContentPayload(),
      })
      void router.invalidate()
      showToast('«Մեր մասին» էջի տվյալները պահպանվեցին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Պահպանման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  const previewHeroImage = aboutImageUrl || HERO_PRODUCE_IMAGE

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են «Մեր մասին» տվյալները...">
      <form onSubmit={handleSave} className="space-y-6">
        {/* Top action bar */}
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
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Պահպանվում է...' : 'Պահպանել փոփոխությունները'}</span>
            </button>
          </div>
        </div>

        {/* SECTION 1: Hero & Image */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <SectionTag number="1" title="Գլխավոր բաժին — էջի վերևի հատվածը և նկարը" />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left text column */}
            <div className="space-y-4 lg:col-span-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLASS}>Վերևի պիտակ</label>
                  <input
                    type="text"
                    value={eyebrow}
                    onChange={(e) => setEyebrow(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Գլխավոր վերնագիր</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Հիմնական տեքստ</label>
                <textarea
                  rows={9}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Գրեք ձեր խանութի մասին պատմությունը․ յուրաքանչյուր նոր տողը կցուցադրվի որպես առանձին պարբերություն։"
                  className={`${INPUT_CLASS} leading-relaxed`}
                />
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Յուրաքանչյուր նոր տողը կայքում ցուցադրվում է որպես առանձին պարբերություն։
                </p>
              </div>
            </div>

            {/* Right hero image column */}
            <div className="space-y-3 lg:col-span-6">
              <label className={LABEL_CLASS}>Գլխավոր նկար</label>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => void handleImageChange(e)}
                className="hidden"
              />

              <div className="group/aboutimg relative overflow-hidden rounded-2xl border border-[#E6ECE9] bg-[#F4F8F6]">
                <img
                  src={previewHeroImage}
                  alt="«Մեր մասին» էջի նկար"
                  className="h-[260px] w-full object-cover sm:h-[320px]"
                />

                <span className="absolute top-3 left-3 rounded-full bg-black/55 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                  {hasCustomAboutImage ? 'Ձեր վերբեռնած նկարը' : 'Լռելյայն նկար'}
                </span>

                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => imageInputRef.current?.click()}
                  className="absolute inset-0 z-10 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover/aboutimg:bg-black/35"
                >
                  <span className="flex scale-95 items-center gap-2 rounded-xl bg-white/95 px-4 py-2.5 text-xs font-bold text-[#1A2433] opacity-0 shadow-lg transition-all duration-200 group-hover/aboutimg:scale-100 group-hover/aboutimg:opacity-100">
                    {uploadingImage ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#10B468]" />
                    ) : (
                      <Camera className="h-4 w-4 text-[#10B468]" />
                    )}
                    <span>{uploadingImage ? 'Վերբեռնվում է...' : 'Փոխել նկարը'}</span>
                  </span>
                </button>

                <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl border border-white/80 bg-white/95 p-2.5 shadow-sm backdrop-blur-md">
                  <div className="grid grid-cols-2 gap-2 divide-x divide-[#EAEFEC]">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E7FCF2] text-[#0E9F5A]">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[10px] text-[#64747D]">
                          Ամենօրյա վերահսկողություն
                        </p>
                        <p className="truncate text-[11px] font-bold text-[#17252D]">
                          100% ստուգված թարմություն
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center pl-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[10px] text-[#64747D]">Անվճար առաքում</p>
                        <p className="truncate text-[11px] font-bold text-[#0E9F5A]">
                          Ավտոմատ կոնտակտներից
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[#64748B]">
                  PNG, WebP, JPG, GIF (մինչև 10 ՄԲ)։ Պահպանվում է անմիջապես։
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#BCE3C9] bg-[#F3FBF7] px-3.5 py-1.5 text-xs font-bold text-[#18754B] transition-colors hover:bg-[#DEF9EC] disabled:opacity-60"
                  >
                    {uploadingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    <span>{uploadingImage ? 'Վերբեռնվում է...' : 'Փոխել նկարը'}</span>
                  </button>
                  {hasCustomAboutImage && (
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => void handleDeleteImage()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Հեռացնել</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Metrics Strip */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <SectionTag number="2" title="Թվային ցուցանիշներ — էջի մեջտեղի 3 սյունակները" />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {metrics.map((metric, idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0E9F5A]">Ցուցանիշ #{idx + 1}</span>
                  <span className="text-sm font-extrabold text-[#17252D] tabular-nums">
                    {metric.value}
                    <span className="text-[#1FD37F]">{metric.suffix}</span>
                  </span>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Պիտակ</label>
                  <input
                    type="text"
                    value={metric.eyebrow}
                    onChange={(e) => updateMetric(idx, { eyebrow: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2.5">
                  <div>
                    <label className={LABEL_CLASS}>Թիվ / արժեք</label>
                    <input
                      type="text"
                      value={metric.value}
                      onChange={(e) => updateMetric(idx, { value: e.target.value })}
                      className={`${INPUT_CLASS} font-bold tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Նշան</label>
                    <input
                      type="text"
                      value={metric.suffix}
                      onChange={(e) => updateMetric(idx, { suffix: e.target.value })}
                      placeholder="+, ֏"
                      className={`${INPUT_CLASS} text-center font-bold text-[#0E9F5A]`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Նկարագրություն</label>
                  <textarea
                    rows={3}
                    value={metric.description}
                    onChange={(e) => updateMetric(idx, { description: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: Philosophy & Services */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <SectionTag number="3" title="Սպասարկման տարբերակներ — 4 հիմնական ուղղությունները" />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="space-y-4 lg:col-span-5">
              <div>
                <label className={LABEL_CLASS}>Բաժնի վերևի պիտակ</label>
                <input
                  type="text"
                  value={philosophyEyebrow}
                  onChange={(e) => setPhilosophyEyebrow(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Բաժնի վերնագիր</label>
                <input
                  type="text"
                  value={philosophyTitle}
                  onChange={(e) => setPhilosophyTitle(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Բաժնի նկարագրություն</label>
                <textarea
                  rows={4}
                  value={philosophyDescription}
                  onChange={(e) => setPhilosophyDescription(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-3 rounded-xl border border-[#F1E2C6] bg-[#FDF5E6] p-4">
                <div className="flex items-center gap-3">
                  <img
                    src={DEAL_CARD_IMAGE}
                    alt="Օրվա հատուկ առաջարկ"
                    className="h-10 w-10 shrink-0 rounded-full border-2 border-white object-cover shadow-xs"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#17252D]">Հատուկ առաջարկի քարտ</p>
                    <p className="text-[11px] text-[#64748B]">
                      Դատարկ թողնելու դեպքում քարտը կթաքցվի կայքից
                    </p>
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Պիտակ</label>
                  <input
                    type="text"
                    value={dealCardEyebrow}
                    onChange={(e) => setDealCardEyebrow(e.target.value)}
                    placeholder="Օրվա հատուկ առաջարկ"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Առաջարկի տեքստ</label>
                  <input
                    type="text"
                    value={dealCardTitle}
                    onChange={(e) => setDealCardTitle(e.target.value)}
                    placeholder="Մինչև 50% զեղչ առաջին պատվերի դեպքում"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-7">
              {principles.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4"
                >
                  <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Համար</label>
                      <input
                        type="text"
                        value={item.number}
                        onChange={(e) => updatePrinciple(idx, { number: e.target.value })}
                        className={`${INPUT_CLASS} text-center font-mono font-extrabold text-[#0E9F5A]`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Վերնագիր</label>
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updatePrinciple(idx, { title: e.target.value })}
                        className={`${INPUT_CLASS} font-bold`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Նկարագրություն</label>
                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={(e) => updatePrinciple(idx, { description: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: Bottom CTA Banner */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <SectionTag number="4" title="Ստորին կոչի բաններ — էջի ամենաներքևի դեղնավուն հատվածը" />

          <div className="rounded-2xl border border-[#F1E2C6] bg-gradient-to-r from-[#FDF4E3] via-[#FBF1DF] to-[#F8E9CE] p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="flex-1 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={LABEL_CLASS}>Պիտակ</label>
                    <input
                      type="text"
                      value={ctaBadge}
                      onChange={(e) => setCtaBadge(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Վերնագիր</label>
                    <input
                      type="text"
                      value={ctaTitle}
                      onChange={(e) => setCtaTitle(e.target.value)}
                      className={`${INPUT_CLASS} font-bold`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Նկարագրություն (դատարկ թողնելու դեպքում ավտոմատ կցուցադրվի հեռախոսահամարը)
                  </label>
                  <textarea
                    rows={3}
                    value={ctaDescription}
                    onChange={(e) => setCtaDescription(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="pointer-events-none shrink-0 select-none">
                <span className="inline-flex items-center gap-2 rounded-xl bg-[#10B468] px-5 py-2.5 text-xs font-bold text-white">
                  <span>Սկսել գնումները</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Save button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Պահպանվում է...' : 'Պահպանել փոփոխությունները'}</span>
          </button>
        </div>
      </form>
    </AdminPageReveal>
  )
}
