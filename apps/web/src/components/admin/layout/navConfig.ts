export const ROUTE_TITLES: Array<{ prefix: string; title: string; exact?: boolean }> = [
  { prefix: '/admin', title: 'Վահանակ', exact: true },
  { prefix: '/admin/products', title: 'Ապրանքներ' },
  { prefix: '/admin/categories', title: 'Կատեգորիաներ' },
  { prefix: '/admin/orders', title: 'Վաճառք և պատվերներ' },
  { prefix: '/admin/discounts', title: 'Զեղչեր և ակցիաներ' },
  { prefix: '/admin/customers', title: 'Հաճախորդներ' },
  { prefix: '/admin/about', title: 'Մեր մասին' },
  { prefix: '/admin/contact', title: 'Կոնտակտ և առաքում' },
  { prefix: '/admin/notifications', title: 'Ծանուցումներ' },
  { prefix: '/admin/settings', title: 'Կարգավորումներ' },
]

export function resolvePageTitle(pathname: string): string {
  const match = ROUTE_TITLES.find((item) =>
    item.exact ? pathname === item.prefix : pathname.startsWith(item.prefix),
  )
  return match?.title ?? 'Ադմին պանել'
}

export function getArmenianGreeting(): string {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Բարի լույս'
  if (hour >= 12 && hour < 18) return 'Բարի օր'
  return 'Բարի երեկո'
}

export function navLinkClass(active: boolean): string {
  return `relative flex items-center justify-between gap-2.5 rounded-lg px-4 py-2.5 text-[13.5px] outline-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#10B468]/35 active:scale-[0.985] ${
    active
      ? 'bg-[#F0FDF7] font-bold text-[#0E9F5A]'
      : 'font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1A2433]'
  }`
}

export function subLinkClass(active: boolean): string {
  return `relative block rounded-lg py-2 pr-3 pl-11 text-[13px] outline-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#10B468]/35 active:scale-[0.985] ${
    active
      ? 'bg-[#F0FDF7] font-bold text-[#0E9F5A]'
      : 'font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1A2433]'
  }`
}
