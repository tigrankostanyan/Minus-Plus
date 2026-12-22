import type { ReactNode } from 'react'
import { Phone } from 'lucide-react'
import type { StoreContact } from '~/types/shop'

export interface FooterSocialLink {
  key: string
  label: string
  href: string
  bgClass: string
  icon: ReactNode
}

function sanitizeSocialHref(url?: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return null
}

export function buildFooterSocialLinks(
  contact: StoreContact | null,
  phone: string,
  phoneHref: string,
): FooterSocialLink[] {
  const rawLinks: Array<Omit<FooterSocialLink, 'href'> & { href: string | null }> = [
    {
      key: 'instagram',
      label: 'Instagram',
      href: sanitizeSocialHref(contact?.instagram),
      bgClass: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]',
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      key: 'facebook',
      label: 'Facebook',
      href: sanitizeSocialHref(contact?.facebook),
      bgClass: 'bg-[#1877F2]',
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <path d="M14.2 21v-7.8h2.6l.4-3h-3V8.2c0-.9.3-1.5 1.5-1.5h1.6V4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.2H8.3v3h2.6V21h3.3z" />
        </svg>
      ),
    },
    {
      key: 'telegram',
      label: 'Telegram',
      href: sanitizeSocialHref(contact?.telegram),
      bgClass: 'bg-[#26A5E4]',
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <path d="M20.7 4.4 3.5 11.1c-1.1.4-1.1 1.1-.2 1.4l4.4 1.4 10.2-6.4c.5-.3.9-.1.5.2l-8.3 7.5-.3 4.5c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9l3.2-15.1c.3-1.3-.5-1.9-1.5-1.2z" />
        </svg>
      ),
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      href: sanitizeSocialHref(contact?.whatsapp),
      bgClass: 'bg-[#25D366]',
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <path d="M20.5 11.8a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.3-4.3A8.5 8.5 0 1 1 20.5 11.8z" />
          <path d="M9.3 8.8c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4 0 .6l-.4.6c-.1.1-.1.3 0 .5.4.8 1.2 1.6 2 2 .2.1.4.1.5 0l.7-.5c.2-.1.4-.1.6 0l1.6.8c.2.1.4.3.4.5 0 .6-.4 1.3-1 1.5-.6.2-1.4.2-2.6-.3-1.4-.6-2.9-1.9-3.8-3.3-.6-.9-.9-1.8-.9-2.5 0-.6.3-1.1.5-1.5z" />
        </svg>
      ),
    },
    {
      key: 'phone',
      label: `Զանգահարել ${phone}`,
      href: phoneHref || null,
      bgClass: 'bg-gradient-to-br from-[#22DA84] to-[#10B468]',
      icon: <Phone className="h-[17px] w-[17px]" aria-hidden="true" />,
    },
  ]

  return rawLinks.flatMap((item) => (item.href ? [{ ...item, href: item.href }] : []))
}

export function FooterSocialLinks({ links }: { links: FooterSocialLink[] }) {
  if (links.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
      {links.map((item) => {
        const isExternal = !item.href.startsWith('tel:')
        return (
          <a
            key={item.key}
            href={item.href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            aria-label={item.label}
            title={item.label}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-white shadow-xs transition-transform duration-200 hover:scale-110 active:scale-95 ${item.bgClass}`}
          >
            {item.icon}
          </a>
        )
      })}
    </div>
  )
}
