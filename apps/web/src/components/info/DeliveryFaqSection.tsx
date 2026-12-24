import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Headphones, Minus, Plus, Sparkles } from 'lucide-react'
import type { FaqItem } from '~/types/shop'

interface DeliveryFaqSectionProps {
  items: FaqItem[]
  phone?: string
  workingHours?: string
}

export function DeliveryFaqSection({
  items,
  phone = '',
  workingHours = '09:00–23:00',
}: DeliveryFaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
      <div className="flex flex-col justify-between gap-10 lg:col-span-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[#6B7280] uppercase">
            ՀՏՀ
          </p>
          <h2 className="mt-2.5 text-[36px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111827] sm:text-[44px]">
            Հաճախ տրվող
            <span className="block text-[#A3ABB5]">հարցեր։</span>
          </h2>
          <p className="mt-4 max-w-[280px] text-[13.5px] leading-[1.6] text-[#6B7280]">
            Դեռ հարցե՞ր ունեք։ Մեր թիմը պատասխանում է ամեն օր՝ {workingHours}։
          </p>
        </div>

        <div className="relative overflow-hidden rounded-[10px] bg-gradient-to-br from-[#065F46] via-[#0E9F5A] to-[#34D399] p-6 text-white shadow-[0_18px_36px_-16px_rgba(6,95,70,0.45)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_16%,rgba(209,250,229,0.5),transparent_58%)]"
          />

          <div className="relative">
            <div className="flex items-start justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-white/20 backdrop-blur-xs">
                <Headphones className="h-5 w-5 text-white" />
              </span>
              <Sparkles className="h-5 w-5 text-white/90" aria-hidden="true" />
            </div>

            <h3 className="mt-5 text-[18px] font-bold tracking-[-0.01em] text-white">
              Կապ մեր թիմի հետ
            </h3>
            <p className="mt-1.5 text-[12.5px] leading-[1.55] text-white/90">
              Հարցերի կամ շտապ պատվերի դեպքում մեր օպերատորները պատրաստ են օգնել Ձեզ։
            </p>

            {phone ? (
              <a
                href={telHref}
                className="mt-5 inline-flex items-center gap-1 rounded-[6px] bg-white px-4 py-2.5 text-xs font-bold text-[#111827] shadow-xs transition-colors hover:bg-[#F3FDF8]"
              >
                <span>{phone}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link
                to="/contact"
                className="mt-5 inline-flex items-center gap-1 rounded-[6px] bg-white px-4 py-2.5 text-xs font-bold text-[#111827] shadow-xs transition-colors hover:bg-[#F3FDF8]"
              >
                <span>Գրել մեզ</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="lg:col-span-8">
        {items.length === 0 ? (
          <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F9FAFB] p-8 text-center text-sm text-[#6B7280]">
            Հարցեր դեռ ավելացված չեն։ Հարցերի դեպքում կապվեք մեր թիմի հետ։
          </div>
        ) : (
          <div className="border-y border-[#E5E7EB] divide-y divide-[#E5E7EB]">
            {items.map((item, idx) => {
              const isOpen = openIndex === idx
              const panelId = `delivery-faq-panel-${idx}`
              const buttonId = `delivery-faq-btn-${idx}`

              return (
                <div key={item.id ?? idx}>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="group flex w-full items-center justify-between gap-6 py-6 text-left sm:py-7"
                  >
                    <span className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#111827] sm:text-[17px]">
                      {item.question}
                    </span>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                        isOpen
                          ? 'bg-[#111827] text-white'
                          : 'bg-[#F3F4F6] text-[#374151] group-hover:bg-[#E5E7EB]'
                      }`}
                    >
                      {isOpen ? (
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    aria-hidden={!isOpen}
                    data-open={isOpen ? 'true' : 'false'}
                    className="pm-accordion-panel"
                  >
                    <div className="pm-accordion-inner">
                      <div className="max-w-[640px] pb-6 pr-12 text-[13.5px] leading-[1.7] text-[#6B7280] sm:pb-7 sm:text-[14px]">
                        {item.answer}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
