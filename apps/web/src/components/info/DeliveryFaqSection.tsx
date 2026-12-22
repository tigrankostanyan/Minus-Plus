import { useState } from 'react'
import { ChevronDown, HelpCircle } from 'lucide-react'

export interface DeliveryFaqItem {
  question: string
  answer: string
}

export function buildDeliveryFaqItems({
  phone,
  workingHours,
  deliveryFee,
  freeThreshold,
  deliveryDuration = '35-50 րոպե',
}: {
  phone: string
  workingHours: string
  deliveryFee: number
  freeThreshold: number
  deliveryDuration?: string
}): DeliveryFaqItem[] {
  const formattedFee = `${deliveryFee.toLocaleString('en-US')} Դ`
  const formattedThreshold = `${freeThreshold.toLocaleString('en-US')} Դ`
  const pricingAnswer =
    deliveryFee === 0 || freeThreshold === 0
      ? 'Առաքումը լիովին անվճար է բոլոր պատվերների դեպքում՝ բոլոր սպասարկվող համայնքներում։'
      : `Ստանդարտ առաքման արժեքը ${formattedFee} է բոլոր սպասարկվող համայնքներում, իսկ ${formattedThreshold} և ավելի պատվերների դեպքում առաքումը լիովին անվճար է։`

  return [
    {
      question: 'Որո՞նք են առաքման աշխատանքային ժամերը։',
      answer: `Մեր սուպերմարկետն ու առաքման ծառայությունը գործում են ամեն օր՝ առանց հանգստյան օրերի, ժամը ${workingHours}։ Պատվերները մշակվում են անմիջապես ստացման պահին և հասցվում ${deliveryDuration}-ում։`,
    },
    {
      question: 'Ինչպե՞ս է հաշվարկվում առաքման արժեքը և ե՞րբ է այն անվճար։',
      answer: pricingAnswer,
    },
    {
      question: 'Ի՞նչ անել, եթե ցանկանում եմ փոփոխել պատվերը կամ կա ժամկետի ուշացում։',
      answer: `Պատվերը հաստատելուց հետո փոփոխություն կատարելու կամ ժամկետը ճշտելու համար կարող եք անմիջապես ${phone ? `զանգահարել ${phone} հեռախոսահամարով` : 'կապվել մեզ հետ կոնտակտների էջի միջոցով'}։ Եղանակային կամ ճանապարհային ծանրաբեռնվածության դեպքում մեր օպերատորը նախապես կտեղեկացնի Ձեզ։`,
    },
    {
      question: 'Կարո՞ղ եմ ստուգել ապրանքների թարմությունը ստացման պահին։',
      answer:
        'Այո, իհարկե։ Դուք կարող եք ստուգել մթերքների տեսքն ու պահպանման ժամկետները առաքիչի ներկայությամբ։ Անհամապատասխանության դեպքում մենք տեղում ապահովում ենք արագ փոխանակում կամ վերադարձ։',
    },
    {
      question: 'Ինչպե՞ս կարող եմ կապ հաստատել աջակցության թիմի հետ։',
      answer: phone
        ? `Հարցերի, շտապ պատվերների կամ առաջարկների համար զանգահարեք մեզ ${phone} համարով ամեն օր՝ ${workingHours}։`
        : `Հարցերի, շտապ պատվերների կամ առաջարկների համար գրեք մեզ կոնտակտների էջի միջոցով ամեն օր՝ ${workingHours}։`,
    },
  ]
}

interface DeliveryFaqSectionProps {
  phone?: string
  workingHours?: string
  deliveryFee?: number
  freeThreshold?: number
  deliveryDuration?: string
}

export function DeliveryFaqSection({
  phone = '',
  workingHours = '09:00–23:00',
  deliveryFee = 800,
  freeThreshold = 10000,
  deliveryDuration = '35-50 րոպե',
}: DeliveryFaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const items = buildDeliveryFaqItems({
    phone,
    workingHours,
    deliveryFee,
    freeThreshold,
    deliveryDuration,
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#DEF9EC] text-[#0E9F5A]">
          <HelpCircle className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-[#253D4E] sm:text-2xl">
            Հաճախ տրվող հարցեր
          </h2>
          <p className="text-xs text-[#47525A] sm:text-sm">
            Աշխատանքային ժամերի, փոփոխությունների և կապի վերաբերյալ կարևոր մանրամասներ
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const isOpen = openIndex === idx
          const panelId = `delivery-faq-panel-${idx}`
          const buttonId = `delivery-faq-btn-${idx}`

          return (
            <div
              key={item.question}
              className={`rounded-2xl border bg-white transition-colors duration-200 ${
                isOpen
                  ? 'border-[#BCE3C9] shadow-[0_8px_24px_-12px_rgba(24,117,75,0.16)]'
                  : 'border-[#ECECEC] hover:border-[#DCEEE4]'
              }`}
            >
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-sm font-bold text-[#253D4E] sm:text-base">
                  {item.question}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isOpen
                      ? 'bg-[#DEF9EC] text-[#0E9F5A]'
                      : 'bg-[#F8FAF9] text-[#47525A]'
                  }`}
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                data-open={isOpen ? 'true' : 'false'}
                className="pm-accordion-panel"
              >
                <div className="pm-accordion-inner">
                  <div className="border-t border-[#F0F4F2] px-5 pb-4 pt-3 text-xs leading-relaxed text-[#4B5862] sm:text-sm">
                    {item.answer}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
