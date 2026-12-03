import {
  Apple,
  Beef,
  Coffee,
  Cookie,
  Croissant,
  Leaf,
  Milk,
  ShoppingBasket,
  Wheat,
} from 'lucide-react'

interface CategoryIconProps {
  iconName: string
  color?: string
  className?: string
}

const ICON_MAP = {
  Milk,
  Apple,
  Beef,
  Croissant,
  Coffee,
  Cookie,
  Wheat,
  Leaf,
} as const

export function CategoryIcon({ iconName, color, className = 'h-5 w-5' }: CategoryIconProps) {
  const Icon = ICON_MAP[iconName as keyof typeof ICON_MAP] ?? ShoppingBasket
  return <Icon className={className} style={color ? { color } : undefined} />
}
