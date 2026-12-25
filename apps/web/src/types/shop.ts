import type { FileItem } from '~/lib/media'
import type {
  CheckoutPaymentMethod,
  OrderPaymentMethod,
  OrderStatus,
} from '~/constants/orders'

export type { CheckoutPaymentMethod, FileItem, OrderPaymentMethod, OrderStatus }

export type CategorySlug = string

export type ProductBadgeType = 'hot' | 'new' | 'sale' | 'best'

export interface Subcategory {
  dbId?: number
  parentId?: number | null
  slug: string
  name: string
  itemCount: number
  files?: FileItem[]
  subcategories?: Subcategory[]
}

export interface ProductBadge {
  type: ProductBadgeType
  label: string
}

export interface ProductSpecs {
  weight: string
  origin: string
  shelfLife: string
  storage: string
  calories?: string
}

export interface ProductVariant {
  id: string
  label: string
  color: string
  stock: number
  slideIndex?: number
  slideIndices?: number[]
  image?: string
  images?: string[]
  // Optional selling attributes (see getVariantProduct)
  sku?: string; name?: string; price?: number; oldPrice?: number; costPrice?: number; discountEndsAt?: string | null
  unit?: string; packOptions?: string[]; description?: string
}

export interface Product {
  id: string
  dbId?: number
  slug: string
  name: string
  category: CategorySlug
  categoryLabel: string
  subcategory: string
  subcategoryLabel: string
  price: number
  oldPrice?: number
  costPrice?: number
  discountEndsAt?: string | null
  unit: string
  producer: string
  stock: number
  image: string
  gallery: string[]
  files?: FileItem[]
  badge?: ProductBadge
  description: string
  specs: ProductSpecs
  packOptions: string[]
  tags: string[]
  variants?: ProductVariant[]
  isPopular?: boolean
  isFeatured?: boolean
  isNew?: boolean
  isTopSelling?: boolean
  isTrending?: boolean
  soldCount?: number
  isDealOfTheDay?: boolean
  dealEndsAtHours?: number
  updatedAt?: string
}

export interface Category {
  dbId?: number
  parentId?: number | null
  slug: CategorySlug
  name: string
  itemCount: number
  files?: FileItem[]
  subcategories: Subcategory[]
}

export interface DealItem {
  id: string
  productId: string
  name: string
  producer: string
  price: number
  oldPrice: number
  image: string
  files?: FileItem[]
  endsAtOffsetHours: number
  endsAt?: string | null
  stock?: number
  unit?: string
  packOptions?: string[]
}

export interface PromoBannerItem {
  id: string
  title: string
  ctaLabel: string
  category: CategorySlug
  bgColor: string
  image: string
  placement?: 'hero_side' | 'promo_row'
  files?: FileItem[]
}

export interface HeroSlide {
  id: string
  title: string
  subtitle: string
  badge: string
  bgColor: string
  image: string
  category?: CategorySlug
  files?: FileItem[]
}

export interface StoredCartItem {
  id: string
  quantity: number
  selectedPack?: string
  variantId?: string
}

export interface CartItem {
  product: Product
  quantity: number
  selectedPack: string
  variantId?: string
  variant?: ProductVariant
}

export interface ToastItem {
  id: number
  title: string
  subtitle: string
  image?: string
  type: 'cart' | 'wish' | 'info' | 'success' | 'update' | 'delete' | 'error'
  sound?: 'cart' | 'wish' | 'remove' | 'info' | 'success' | 'update' | 'error' | 'none'
  leaving?: boolean
}

export interface OrderLocation {
  lat: number
  lng: number
  accuracy?: number
  mapsUrl: string
  resolvedAddress?: string
}

export interface OrderItemSummary {
  productName: string
  selectedPack: string
  variantId?: string | null
  variantLabel?: string | null
  variantColor?: string | null
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface OrderRecord {
  id: string
  createdAt: string
  updatedAt?: string
  customerName: string
  phone: string
  address: string
  deliveryDistrict?: string
  location?: OrderLocation
  payment: OrderPaymentMethod
  notes?: string | null
  subtotal?: number
  discountAmount?: number
  deliveryFee?: number
  deliveryDistanceKm?: number | null
  deliveryFeePerKm?: number | null
  deliveryDistanceSource?: 'road' | 'estimate' | 'direct' | null
  total: number
  itemCount: number
  status: OrderStatus
  deliveryTimeframe?: string | null
  items?: OrderItemSummary[]
}

export type SortOption = 'popular' | 'price-asc' | 'price-desc'

export interface ProductFilter {
  category?: CategorySlug | 'all'
  subcategory?: string
  query?: string
  maxPrice?: number
  tags?: string[]
  tab?: 'all' | 'featured' | 'popular' | 'new' | 'deals'
  sort?: SortOption
  page?: number
  limit?: number
}

export interface StoreContact {
  email: string
  address: string
  phone: string
  companyName: string
  map_iframe?: string | null
  facebook?: string | null
  instagram?: string | null
  whatsapp?: string | null
  telegram?: string | null
  workingHours?: { daily?: string; deliveryDuration?: string } | null
  deliveryDuration?: string
  freeDeliveryThreshold: number
  freeDeliveryMaxKm?: number | null
  maxDeliveryDistanceKm?: number
  deliveryFee: number
  deliveryFeePerKm?: number
  storeLat?: number
  storeLng?: number
  defaultDeliveryDistrict: string
  deliveryDistricts: string[]
}

export interface AboutMetricItem {
  eyebrow: string
  value: string
  suffix: string
  description: string
}

export interface AboutPrincipleItem {
  number: string
  title: string
  description: string
}

export interface AboutPageContent {
  eyebrow?: string
  metrics?: AboutMetricItem[]
  philosophyEyebrow?: string
  philosophyTitle?: string
  philosophyDescription?: string
  dealCardEyebrow?: string
  dealCardTitle?: string
  principles?: AboutPrincipleItem[]
  ctaBadge?: string
  ctaTitle?: string
  ctaDescription?: string
}

export interface AboutInfo {
  title: string
  description: string
  image_url?: string | null
  content?: AboutPageContent | null
  files?: FileItem[]
}

export interface SiteImagesMap {
  logo: string
  deliveryVan: string
  deliveryPromo: string
  shopBanner: string
  shopBannerMobile: string
  ogDefault: string
  favicon: string
}

export interface FaqItem {
  id: number
  question: string
  answer: string
  category?: string
}

export interface SiteSettingsData {
  id?: number
  logo_url?: string | null
  files?: FileItem[]
  siteImages?: Partial<SiteImagesMap>
  turnstileEnabled?: boolean
  turnstileSiteKey?: string | null
}
