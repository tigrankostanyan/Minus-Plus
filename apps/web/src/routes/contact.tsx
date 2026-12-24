import { useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, Clock, Loader2, Mail, MapPin, Phone, Send } from 'lucide-react'
import { InfoPageHeaderBar } from '~/components/info/InfoPageHeaderBar'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { sendContactMessageApi } from '~/services/orderService'
import { buildCanonicalUrl } from '~/utils/canonical'
import { buildOsmEmbedUrl } from '~/utils/geolocation'
import { getSafeMapEmbedUrl } from '~/utils/safeHtml'

const DEFAULT_MAP_EMBED_URL =
  'https://www.openstreetmap.org/export/embed.html?bbox=43.945%2C40.605%2C43.985%2C40.630&layer=mapnik&marker=40.6175%2C43.965'

export const Route = createFileRoute('/contact')({
  head: () => ({
    meta: [
      { title: 'Կոնտակտներ և հասցե | Plus-Minus' },
      { property: 'og:title', content: 'Կոնտակտներ և հասցե | Plus-Minus' },
      {
        name: 'description',
        content: 'Plus-Minus սուպերմարկետի հասցեն, աշխատանքային ժամերը, կոնտակտային տվյալները և տեղադրությունը քարտեզի վրա։',
      },
    ],
    links: [{ rel: 'canonical', href: buildCanonicalUrl('/contact') }],
  }),
  component: ContactPage,
})

function ContactPage() {
  const { contact } = useStoreConfig()

  const address = contact?.address?.trim() || 'Ք․ Արթիկ'
  const phone = contact?.phone?.trim() || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined
  const email = contact?.email?.trim() || ''
  const hours = contact?.workingHours?.daily?.trim() || 'Ամեն օր՝ 09:00 - 23:00'
  const storeLat = contact?.storeLat != null ? Number(contact.storeLat) : NaN
  const storeLng = contact?.storeLng != null ? Number(contact.storeLng) : NaN
  const mapEmbedUrl =
    Number.isFinite(storeLat) && Number.isFinite(storeLng)
      ? buildOsmEmbedUrl(storeLat, storeLng)
      : getSafeMapEmbedUrl(contact?.map_iframe) || DEFAULT_MAP_EMBED_URL

  const [name, setName] = useState('')
  const [senderPhone, setSenderPhone] = useState('')
  const [senderEmail, setSenderEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setFeedback(null)
    setSubmitting(true)
    try {
      const res = await sendContactMessageApi({
        name: name.trim(),
        phone: senderPhone.trim(),
        email: senderEmail.trim(),
        subject: subject.trim() || undefined,
        message: message.trim(),
      })
      if (!res) {
        setFeedback({ ok: false, text: 'Սերվերը չի պատասխանում։ Խնդրում ենք փորձել քիչ անց։' })
      } else if (res.ok) {
        setFeedback({ ok: true, text: res.message })
        setName('')
        setSenderPhone('')
        setSenderEmail('')
        setSubject('')
        setMessage('')
      } else {
        setFeedback({ ok: false, text: res.message })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container-pm py-5 sm:py-8 lg:py-10">
      <InfoPageHeaderBar active="contact" />

      <div className="mb-8 mt-7 max-w-2xl space-y-2 sm:mt-9">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
          Կոնտակտ և հասցե
        </p>
        <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-[#1A2433] sm:text-3xl lg:text-[36px]">
          Կապ մեզ հետ և խանութի հասցեն
        </h1>
        <p className="text-sm leading-relaxed text-[#45505E] sm:text-[15px]">
          Այցելեք մեզ կամ կապվեք հարցերի և պատվերների հետ կապված ցանկացած հարցով։
        </p>
      </div>

      <div className="overflow-hidden rounded-[10px] border border-[#E5E8EC] bg-white shadow-[0_10px_28px_-18px_rgba(20,45,35,0.14)] lg:grid lg:grid-cols-12">
        <div className="flex min-w-0 flex-col justify-between gap-6 p-4 min-[360px]:p-6 sm:p-8 lg:col-span-5">
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#17252D] sm:text-xl">
              Մեր խանութը քարտեզի վրա
            </h2>

            <div className="space-y-3.5 text-sm text-[#4F5D57]">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#E7FCF2] text-[#0E9F5A]">
                  <MapPin className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#8D9299]">Հասցե</p>
                  <p className="break-words font-bold text-[#17252D]">{address}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#E7FCF2] text-[#0E9F5A]">
                  <Clock className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#8D9299]">Աշխատանքային ժամեր</p>
                  <p className="break-words font-bold text-[#17252D]">{hours}</p>
                </div>
              </div>

              {phone && (
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#E7FCF2] text-[#0E9F5A]">
                    <Phone className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#8D9299]">Հեռախոս</p>
                    <a href={telHref} className="break-all font-bold text-[#0E9F5A] hover:underline">
                      {phone}
                    </a>
                  </div>
                </div>
              )}

              {email && (
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#E7FCF2] text-[#0E9F5A]">
                    <Mail className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#8D9299]">Էլ․ փոստ</p>
                    <a
                      href={`mailto:${email}`}
                      className="break-all font-bold text-[#17252D] transition-colors hover:text-[#0E9F5A]"
                    >
                      {email}
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2">
            <Link to="/shop" className="btn-primary gap-2 px-5 py-3 text-sm">
              <span>Անցնել խանութ</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="min-h-[320px] min-w-0 overflow-hidden bg-[#F4F8F6] lg:col-span-7 lg:min-h-[420px]">
          <iframe
            title="Plus-Minus խանութի քարտեզ"
            src={mapEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            style={{ width: '100%', maxWidth: '100%' }}
            className="block h-full min-h-[320px] w-full max-w-full border-0 lg:min-h-[420px]"
          />
        </div>
      </div>

      <section className="mt-8 overflow-hidden rounded-[10px] border border-[#E5E8EC] bg-white p-4 shadow-[0_10px_28px_-18px_rgba(20,45,35,0.1)] min-[360px]:p-6 sm:p-8">
        <div className="max-w-xl">
          <h2 className="text-lg font-extrabold text-[#17252D] sm:text-xl">
            Ուղարկել հաղորդագրություն
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5B6470] sm:text-sm">
            Գրեք մեզ ձեր հարցը կամ առաջարկը, և մեր թիմը կպատասխանի հնարավորինս արագ։
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-name" className="mb-1 block text-xs font-semibold text-[#374151]">
              Անուն *
            </label>
            <input
              id="contact-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ձեր անունը"
              className="w-full rounded-[8px] border border-[#E2E8F0] bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="contact-phone" className="mb-1 block text-xs font-semibold text-[#374151]">
              Հեռախոսահամար *
            </label>
            <input
              id="contact-phone"
              type="tel"
              required
              maxLength={50}
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value)}
              placeholder="+374 91 00 00 00"
              className="w-full rounded-[8px] border border-[#E2E8F0] bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="contact-email" className="mb-1 block text-xs font-semibold text-[#374151]">
              Էլ․ փոստ *
            </label>
            <input
              id="contact-email"
              type="email"
              required
              maxLength={254}
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-[8px] border border-[#E2E8F0] bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="contact-subject" className="mb-1 block text-xs font-semibold text-[#374151]">
              Թեմա
            </label>
            <input
              id="contact-subject"
              type="text"
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Պատվեր, համագործակցություն և այլն"
              className="w-full rounded-[8px] border border-[#E2E8F0] bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:bg-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="contact-message" className="mb-1 block text-xs font-semibold text-[#374151]">
              Հաղորդագրություն *
            </label>
            <textarea
              id="contact-message"
              required
              rows={4}
              maxLength={5000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Գրեք ձեր հաղորդագրությունը…"
              className="w-full rounded-[8px] border border-[#E2E8F0] bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:bg-white"
            />
          </div>

          {feedback && (
            <div
              className={`sm:col-span-2 flex items-center gap-2 rounded-[8px] px-4 py-2.5 text-xs font-semibold ${
                feedback.ok
                  ? 'border border-[#BCE3C9] bg-[#F3FBF7] text-[#0E9F5A]'
                  : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {feedback.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full gap-2 px-6 py-3 text-sm disabled:opacity-60 sm:w-auto"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>{submitting ? 'Ուղարկվում է…' : 'Ուղարկել հաղորդագրությունը'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
