import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

interface InfoPageHeaderBarProps {
  active: 'delivery' | 'about' | 'contact'
}

const LABELS: Record<InfoPageHeaderBarProps['active'], string> = {
  delivery: 'Առաքում և վճարում',
  about: 'Մեր մասին',
  contact: 'Կոնտակտներ և հասցե',
}

export function InfoPageHeaderBar({ active }: InfoPageHeaderBarProps) {
  return (
    <nav aria-label="Նավիգացիոն շղթա" className="flex items-center gap-1.5 text-xs sm:text-[13px]">
      <Link
        to="/"
        className="font-medium text-[#6B7280] transition-colors hover:text-[#0E9F5A]"
      >
        Գլխավոր
      </Link>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
      <span className="font-semibold text-[#1A2433]">{LABELS[active]}</span>
    </nav>
  )
}
