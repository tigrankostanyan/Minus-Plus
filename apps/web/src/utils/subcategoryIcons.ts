import {
  Apple,
  Beef,
  Bug,
  Cookie,
  Croissant,
  Egg,
  Fish,
  Milk,
  Package,
  Palette,
  PenTool,
  Scissors,
  Snowflake,
  Sparkles,
  Utensils,
  Wheat,
  type LucideIcon,
} from 'lucide-react'

export interface SubcategoryFallbackIcon {
  icon: LucideIcon
  bg: string
  color: string
}

const SUBCATEGORY_ICON_MAP: Record<string, SubcategoryFallbackIcon> = {
  'maqroutyan-paraga': { icon: Sparkles, bg: 'bg-[#ECFDF5]', color: 'text-[#0E9F5A]' },
  'mijatneri-dem-mijots': { icon: Bug, bg: 'bg-[#FFF7ED]', color: 'text-[#EA580C]' },
  'saprvelou-hamar': { icon: Scissors, bg: 'bg-[#EFF6FF]', color: 'text-[#2563EB]' },
  kosmetika: { icon: Palette, bg: 'bg-[#FDF2F8]', color: 'text-[#DB2777]' },
  'grenakan-pitouyq': { icon: PenTool, bg: 'bg-[#FEF2F2]', color: 'text-[#DC2626]' },
  'khohanotsayin-paraganer': { icon: Utensils, bg: 'bg-[#F0FDF4]', color: 'text-[#16A34A]' },
  'banjareghen-mirg': { icon: Apple, bg: 'bg-[#F0FDF4]', color: 'text-[#16A34A]' },
  'katnamterq-dzou': { icon: Milk, bg: 'bg-[#EFF6FF]', color: 'text-[#2563EB]' },
  'panir-karag-margarin': { icon: Egg, bg: 'bg-[#FEFCE8]', color: 'text-[#CA8A04]' },
  'hats-lavash': { icon: Wheat, bg: 'bg-[#FFFBEB]', color: 'text-[#D97706]' },
  'hatsaboulkeghen-qaghtsraveniq': { icon: Croissant, bg: 'bg-[#FFF7ED]', color: 'text-[#EA580C]' },
  mis: { icon: Beef, bg: 'bg-[#FEF2F2]', color: 'text-[#DC2626]' },
  msamterq: { icon: Beef, bg: 'bg-[#FFF1F2]', color: 'text-[#E11D48]' },
  'dzouk-tsovamterq': { icon: Fish, bg: 'bg-[#ECFEFF]', color: 'text-[#0891B2]' },
  'patrasti-nakhachash-patil': { icon: Cookie, bg: 'bg-[#FEFCE8]', color: 'text-[#CA8A04]' },
  'saretsvats-mterq': { icon: Snowflake, bg: 'bg-[#F0F9FF]', color: 'text-[#0284C7]' },
}

export function getSubcategoryFallbackIcon(slug: string): SubcategoryFallbackIcon {
  return SUBCATEGORY_ICON_MAP[slug] ?? {
    icon: Package,
    bg: 'bg-[#ECFDF5]',
    color: 'text-[#0E9F5A]',
  }
}
