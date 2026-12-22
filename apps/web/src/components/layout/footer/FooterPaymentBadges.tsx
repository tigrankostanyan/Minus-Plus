import { Banknote } from 'lucide-react'

export function FooterPaymentBadges() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
      <span
        title="ArCa"
        className="inline-flex h-8 items-center rounded-[8px] border border-[#E3E6EA] bg-white px-2.5 shadow-2xs"
      >
        <svg viewBox="0 0 54 18" className="h-3.5 w-auto" aria-label="ArCa">
          <text
            x="0"
            y="14"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="14"
            fill="#00529B"
          >
            Ar
          </text>
          <text
            x="17"
            y="14"
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="14"
            fill="#E31837"
          >
            Ca
          </text>
        </svg>
      </span>

      <span
        title="VISA"
        className="inline-flex h-8 items-center rounded-[8px] border border-[#E3E6EA] bg-white px-2.5 shadow-2xs"
      >
        <svg viewBox="0 0 48 16" className="h-3 w-auto" aria-label="VISA">
          <text
            x="0"
            y="14"
            fontFamily="system-ui, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="15"
            letterSpacing="0.5"
            fill="#1A1F71"
          >
            VISA
          </text>
        </svg>
      </span>

      <span
        title="Mastercard"
        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[#E3E6EA] bg-white px-2.5 shadow-2xs"
      >
        <svg viewBox="0 0 28 18" className="h-3.5 w-auto" aria-hidden="true">
          <circle cx="10" cy="9" r="7.5" fill="#EB001B" />
          <circle cx="18" cy="9" r="7.5" fill="#F79E1B" fillOpacity="0.9" />
        </svg>
        <span className="text-[11px] font-bold tracking-tight text-[#1A2433]">Mastercard</span>
      </span>

      <span
        title="Idram"
        className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[#E3E6EA] bg-white px-2.5 shadow-2xs"
      >
        <span className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#FF6B00] text-[10px] font-black text-white">
          i
        </span>
        <span className="text-[11px] font-extrabold tracking-tight text-[#FF6B00]">Idram</span>
      </span>

      <span
        title="Կանխիկ"
        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[#E3E6EA] bg-white px-2.5 text-[11px] font-bold text-[#1A2433] shadow-2xs"
      >
        <Banknote className="h-3.5 w-3.5 text-[#0E9F5A]" />
        <span>Կանխիկ</span>
      </span>
    </div>
  )
}
