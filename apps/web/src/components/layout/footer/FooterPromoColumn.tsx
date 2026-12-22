import { useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Loader2, Truck } from 'lucide-react'
import { scrollPageToTop } from '~/lib/smoothScroll'
import { subscribeNewsletterApi } from '~/services/orderService'
import type { StoreContact } from '~/types/shop'
import { freeDeliveryText } from '~/utils/format'
import { FooterSocialLinks, type FooterSocialLink } from './FooterSocialLinks'

interface FooterPromoColumnProps {
  contact: StoreContact | null
  district: string
  freeThreshold: number
  socialLinks: FooterSocialLink[]
}

export function FooterPromoColumn({
  contact,
  district,
  freeThreshold,
  socialLinks,
}: FooterPromoColumnProps) {
  const [subEmail, setSubEmail] = useState('')
  const [subLoading, setSubLoading] = useState(false)
  const [subFeedback, setSubFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault()
    const clean = subEmail.trim()
    if (!clean || subLoading) return
    setSubLoading(true)
    setSubFeedback(null)
    try {
      const res = await subscribeNewsletterApi(clean)
      if (!res) {
        setSubFeedback({ ok: false, text: 'Սերվերը չի պատասխանում։' })
      } else if (res.ok) {
        setSubFeedback({ ok: true, text: res.message })
        setSubEmail('')
      } else {
        setSubFeedback({ ok: false, text: res.message })
      }
    } finally {
      setSubLoading(false)
    }
  }

  return (
    <div className="space-y-3 lg:col-span-3">
      <div className="relative overflow-hidden rounded-[10px] bg-gradient-to-br from-[#1FD37F] via-[#10B468] to-[#0B874B] p-5 text-white shadow-[0_12px_28px_-10px_rgba(16,180,104,0.45)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 right-8 h-24 w-24 rounded-full bg-white/10"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-white/20 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs">
            <Truck className="h-3.5 w-3.5" />
            <span>
              {contact?.deliveryDuration?.trim() ||
                contact?.workingHours?.deliveryDuration?.trim() ||
                '35-50 րոպե'}
            </span>
          </span>
          <span className="text-[11px] font-bold tracking-wider text-white/85 uppercase">
            {contact?.companyName?.trim() || 'Plus-Minus'}
          </span>
        </div>

        <h3 className="relative z-10 mt-4 text-[17px] font-bold leading-snug">
          {district ? `Արագ առաքում ${district}-ում` : 'Արագ և թարմ առաքում'}
        </h3>
        <p className="relative z-10 mt-1.5 text-xs leading-relaxed text-white/90">
          {freeThreshold > 0
            ? `${freeDeliveryText(freeThreshold)}։`
            : 'Պատվիրեք թարմ մթերքներ օնլայն և ստացեք անմիջապես ձեր դռան մոտ։'}
        </p>

        <Link
          to="/shop"
          search={{}}
          onClick={() => scrollPageToTop()}
          className="relative z-10 mt-4 inline-flex items-center gap-1.5 rounded-[8px] bg-white px-4 py-2 text-xs font-bold text-[#0E9F5A] shadow-xs transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          <span>Սկսել գնումները</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <FooterSocialLinks links={socialLinks} />

      <form onSubmit={(e) => void handleSubscribe(e)} className="pt-1">
        <label htmlFor="footer-newsletter-email" className="sr-only">
          Էլ․ փոստ բաժանորդագրության համար
        </label>
        <div className="flex items-center gap-1.5 rounded-[10px] border border-[#DDE2E7] bg-white p-1 shadow-2xs focus-within:border-[#10B468]">
          <input
            id="footer-newsletter-email"
            type="email"
            required
            value={subEmail}
            onChange={(e) => setSubEmail(e.target.value)}
            placeholder="Էլ․ փոստ՝ զեղչերի համար"
            className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-xs text-[#1A2433] placeholder:text-[#8D9299] outline-none"
          />
          <button
            type="submit"
            disabled={subLoading}
            className="inline-flex shrink-0 items-center justify-center rounded-[8px] bg-[#10B468] px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#0E9F5A] disabled:opacity-60 min-[360px]:px-3"
          >
            {subLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Բաժանորդագրվել'}
          </button>
        </div>
        {subFeedback && (
          <p
            className={`mt-1.5 text-[11px] font-medium ${
              subFeedback.ok ? 'text-[#0E9F5A]' : 'text-rose-600'
            }`}
          >
            {subFeedback.text}
          </p>
        )}
      </form>
    </div>
  )
}
