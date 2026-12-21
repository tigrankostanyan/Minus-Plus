import { Link } from '@tanstack/react-router'
import { ChevronRight, Info, Truck } from 'lucide-react'

interface InfoPageHeaderBarProps {
  active: 'delivery' | 'about'
}

export function InfoPageHeaderBar({ active }: InfoPageHeaderBarProps) {
  const currentLabel = active === 'delivery' ? 'Առաքում և վճարում' : 'Մեր մասին'

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Նավիգացիոն շղթա" className="flex items-center gap-1.5 text-xs sm:text-sm">
        <Link
          to="/"
          className="font-semibold text-[#47525A] transition-colors hover:text-[#0E9F5A]"
        >
          Գլխավոր
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8A949E]" aria-hidden="true" />
        <span className="font-bold text-[#253D4E]">{currentLabel}</span>
      </nav>

      <div className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[#DCEEE4] bg-[#F5FAF7] p-1">
        <Link
          to="/delivery"
          aria-current={active === 'delivery' ? 'page' : undefined}
          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-all min-[360px]:px-3 min-[360px]:text-xs ${
            active === 'delivery'
              ? 'bg-white text-[#0E9F5A] shadow-xs'
              : 'text-[#4B5862] hover:text-[#0E9F5A]'
          }`}
        >
          <Truck className="h-3.5 w-3.5 shrink-0" />
          <span>Առաքում և վճարում</span>
        </Link>
        <Link
          to="/about"
          aria-current={active === 'about' ? 'page' : undefined}
          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-all min-[360px]:px-3 min-[360px]:text-xs ${
            active === 'about'
              ? 'bg-white text-[#0E9F5A] shadow-xs'
              : 'text-[#4B5862] hover:text-[#0E9F5A]'
          }`}
        >
          <Info className="h-3.5 w-3.5 shrink-0" />
          <span>Մեր մասին</span>
        </Link>
      </div>
    </div>
  )
}
