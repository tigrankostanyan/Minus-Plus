export const INPUT_CLASS =
  'w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468]'

export const LABEL_CLASS = 'mb-1 block text-xs font-semibold text-[#475569]'

export function SectionTag({ number, title }: { number: string; title: string }) {
  return (
    <div className="mb-5 flex items-center gap-2 border-b border-[#EEF2F0] pb-2.5">
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#E7FCF2] px-1.5 text-[11px] font-extrabold text-[#0E9F5A]">
        {number}
      </span>
      <span className="text-xs font-bold tracking-wide text-[#334155]">{title}</span>
    </div>
  )
}
