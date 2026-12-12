import { useId } from 'react'

interface CategoryIconProps {
  iconName: string
  color?: string
  className?: string
}

export const CATEGORY_ICON_NAMES = [
  'Milk',
  'Apple',
  'Beef',
  'Croissant',
  'Coffee',
  'Cookie',
  'Wine',
  'Wheat',
  'Leaf',
  'Fish',
  'Package',
  'ShoppingBasket',
] as const

export type CategoryIconName = (typeof CATEGORY_ICON_NAMES)[number]

export function CategoryIcon({
  iconName,
  className = 'h-5 w-5',
}: CategoryIconProps) {
  const uid = useId().replace(/:/g, '')
  const id = (name: string) => `${uid}-${name}`

  switch (iconName) {
    case 'Milk':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('milk-body')} x1="10" y1="8" x2="26" y2="33" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#EAF6FF" />
              <stop offset="100%" stopColor="#C8E6FA" />
            </linearGradient>
            <linearGradient id={id('milk-cap')} x1="13" y1="3" x2="23" y2="9" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60B8F5" />
              <stop offset="100%" stopColor="#2684D6" />
            </linearGradient>
            <linearGradient id={id('milk-band')} x1="11" y1="17" x2="25" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7CC8FA" />
              <stop offset="100%" stopColor="#3B9AE8" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="33" rx="8.5" ry="2" fill="#2684D6" fillOpacity="0.16" />
          <path
            d="M14 8.5L11.2 13.8C10.7 14.7 10.5 15.7 10.5 16.7V29C10.5 30.9 12 32.5 14 32.5H22C24 32.5 25.5 30.9 25.5 29V16.7C25.5 15.7 25.3 14.7 24.8 13.8L22 8.5H14Z"
            fill={`url(#${id('milk-body')})`}
            stroke="#A9D4F5"
            strokeWidth="0.9"
          />
          <rect x="13" y="3.5" width="10" height="4.8" rx="2" fill={`url(#${id('milk-cap')})`} />
          <rect x="14.2" y="4.5" width="3" height="1.2" rx="0.6" fill="#FFFFFF" fillOpacity="0.55" />
          <rect x="11" y="18" width="14" height="8.2" rx="1.6" fill={`url(#${id('milk-band')})`} />
          <circle cx="18" cy="22.1" r="2.4" fill="#FFFFFF" fillOpacity="0.92" />
          <path d="M13.5 13.5C12.8 15 12.6 16.2 12.6 17.5V28.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.85" />
        </svg>
      )

    case 'Apple':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={id('apple-red')} cx="38%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#FF7A6B" />
              <stop offset="55%" stopColor="#EA3B2E" />
              <stop offset="100%" stopColor="#B81E17" />
            </radialGradient>
            <linearGradient id={id('carrot')} x1="19" y1="12" x2="31" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFB042" />
              <stop offset="60%" stopColor="#F57A1D" />
              <stop offset="100%" stopColor="#D9570D" />
            </linearGradient>
            <linearGradient id={id('leaf-g')} x1="12" y1="5" x2="21" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#72D968" />
              <stop offset="100%" stopColor="#269948" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="32.5" rx="11" ry="2.2" fill="#9C4221" fillOpacity="0.14" />
          {/* Carrot behind right */}
          <path d="M25.5 7.5C27.5 6.8 29.8 7.5 30.2 9.4C28.2 10.2 26.2 9.6 25.5 7.5Z" fill="#35A853" />
          <path d="M26.5 9.8C28.4 9.7 30.5 10.8 30.5 12.6C28.4 12.9 26.8 11.7 26.5 9.8Z" fill="#52C46B" />
          <path
            d="M23.2 11.6C25.4 10.7 28.4 12.4 28.2 15.1L25.4 29.3C25.1 30.8 23.2 31.1 22.5 29.8L18.4 16.4C17.8 14.3 21 12.5 23.2 11.6Z"
            fill={`url(#${id('carrot')})`}
          />
          <path d="M22.2 16.5H26M22.6 20.5H25.7M23.1 24.5H25.1" stroke="#C74D0B" strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.45" />
          {/* Apple front left */}
          <path d="M13.8 10.4C13.6 8.3 14.4 6.6 15.6 5.8" stroke="#6E4427" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M14.7 9.4C16.2 6.4 19.8 5.6 21.5 7.6C19.6 9.8 16.8 10.5 14.7 9.4Z" fill={`url(#${id('leaf-g')})`} />
          <path
            d="M14.2 11.8C11.4 10.4 6.5 12.2 6 17.8C5.5 23.2 8.7 30.5 12.8 30.8C14.1 30.9 14.8 30.1 15.6 30.1C16.4 30.1 17.2 30.9 18.4 30.8C22 30.5 24.2 24.1 23.8 18.2C23.4 12.6 18.2 10.4 15.6 11.8C15.1 12.1 14.7 12.1 14.2 11.8Z"
            fill={`url(#${id('apple-red')})`}
          />
          <ellipse cx="10.4" cy="17.2" rx="1.8" ry="3.4" transform="rotate(-16 10.4 17.2)" fill="#FFFFFF" fillOpacity="0.38" />
        </svg>
      )

    case 'Beef':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('meat-top')} x1="6" y1="8" x2="30" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F57B7B" />
              <stop offset="50%" stopColor="#DC4548" />
              <stop offset="100%" stopColor="#B42B30" />
            </linearGradient>
            <linearGradient id={id('meat-side')} x1="6" y1="20" x2="30" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#B62D32" />
              <stop offset="100%" stopColor="#7F191E" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="31.5" rx="11.5" ry="2.2" fill="#8C1D22" fillOpacity="0.16" />
          {/* Thickness side */}
          <path
            d="M5.5 19.5C5.5 25.5 11.5 29.8 19.5 29.6C26.2 29.4 30.8 26.2 30.8 21.5V17.8H5.5V19.5Z"
            fill={`url(#${id('meat-side')})`}
          />
          {/* Cream fat rim */}
          <path
            d="M6.2 16.4C6.8 10.6 12.6 7.5 18.8 8C24.8 8.5 30.8 12.2 30.6 17.8C30.4 22.8 25.2 26.2 18.6 26.2C11.4 26.2 5.6 22.2 6.2 16.4Z"
            fill="#FDECE8"
          />
          {/* Inner steak */}
          <path
            d="M8.3 16.6C8.8 12.2 13.4 9.7 18.6 10.1C23.5 10.5 28.4 13.4 28.2 17.6C28 21.4 23.9 24.1 18.5 24.1C12.7 24.1 7.8 21 8.3 16.6Z"
            fill={`url(#${id('meat-top')})`}
          />
          {/* Bone + marbling */}
          <ellipse cx="13.5" cy="15.8" rx="2.7" ry="2.1" transform="rotate(-14 13.5 15.8)" fill="#FFF5F2" />
          <ellipse cx="13.5" cy="15.8" rx="1.2" ry="0.9" transform="rotate(-14 13.5 15.8)" fill="#E3B8B2" />
          <path
            d="M19.5 13.5C21.2 14.3 23.2 14.2 24.8 15.6M18 19.5C20.5 18.8 22.6 19.7 24.4 18.6"
            stroke="#FFD6D1"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeOpacity="0.72"
          />
        </svg>
      )

    case 'Croissant':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('crois-main')} x1="8" y1="8" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFD278" />
              <stop offset="52%" stopColor="#EB9E38" />
              <stop offset="100%" stopColor="#C16F19" />
            </linearGradient>
            <linearGradient id={id('crois-mid')} x1="12" y1="9" x2="24" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE19C" />
              <stop offset="100%" stopColor="#D98322" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="30.5" rx="11.5" ry="2.2" fill="#A65E14" fillOpacity="0.16" />
          {/* Outer tips */}
          <path
            d="M6.2 22.5C5.2 17.5 8.2 11.4 14.5 9.8C20.8 8.2 27.6 11.4 29.8 18.2C31.2 22.5 29.6 26.8 26.4 27.4C24.2 27.8 22.6 25.8 22 23.6C20.4 22.4 16 22.2 14.2 23.8C13.2 26 11.4 27.8 9.2 27.4C7 27 6.6 24.5 6.2 22.5Z"
            fill={`url(#${id('crois-main')})`}
          />
          {/* Center plump fold */}
          <path
            d="M12.2 12.2C14.8 9.6 21.2 9.6 23.8 12.4C25.2 15.8 24.6 20.6 22.4 23.2C19.6 22.2 16.4 22.2 13.6 23.2C11.4 20.6 10.8 15.8 12.2 12.2Z"
            fill={`url(#${id('crois-mid')})`}
          />
          {/* Ridge creases */}
          <path d="M12.4 12.4C11.2 15.8 11.4 19.8 13.4 23.2" stroke="#B46212" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.55" />
          <path d="M23.6 12.4C24.8 15.8 24.6 19.8 22.6 23.2" stroke="#B46212" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.55" />
          <path d="M15.2 13.2C16.8 12.2 19.4 12.2 21 13.2" stroke="#FFF4D1" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.75" />
        </svg>
      )

    case 'Coffee':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('juice')} x1="7" y1="8" x2="18" y2="29" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#65D6C8" />
              <stop offset="100%" stopColor="#269A9E" />
            </linearGradient>
            <linearGradient id={id('cup')} x1="18" y1="12" x2="29" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5F0E8" />
              <stop offset="100%" stopColor="#D6C8B8" />
            </linearGradient>
            <linearGradient id={id('sleeve')} x1="18" y1="18" x2="29" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8A5A3C" />
              <stop offset="100%" stopColor="#5C3620" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="32" rx="11.5" ry="2" fill="#1D5C5C" fillOpacity="0.16" />
          {/* Juice carton left */}
          <path d="M11.5 5.2L13.6 8.6" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="7.5" y="9" width="10.5" height="20.5" rx="2.2" fill={`url(#${id('juice')})`} />
          <rect x="9.3" y="13.8" width="6.9" height="6.8" rx="1.4" fill="#FFF7D6" />
          <circle cx="12.75" cy="17.2" r="2.1" fill="#F59E0B" />
          {/* Coffee cup right */}
          <path d="M17.8 14.5H29.4L27.9 29.8C27.8 30.8 27 31.5 26 31.5H21.2C20.2 31.5 19.4 30.8 19.3 29.8L17.8 14.5Z" fill={`url(#${id('cup')})`} />
          <path d="M18.4 18.8H28.8L28.2 25.2H19L18.4 18.8Z" fill={`url(#${id('sleeve')})`} />
          <circle cx="23.6" cy="22" r="1.6" fill="#E9C79B" />
          <rect x="16.8" y="12.2" width="13.6" height="2.6" rx="1.2" fill="#4A3224" />
          <path d="M19 12.2L20 10.2H27.2L28.2 12.2H19Z" fill="#634332" />
        </svg>
      )

    case 'Cookie':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('choc')} x1="9" y1="6" x2="24" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8C5236" />
              <stop offset="100%" stopColor="#522B19" />
            </linearGradient>
            <linearGradient id={id('wrap')} x1="11" y1="15" x2="29" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF6B8A" />
              <stop offset="100%" stopColor="#D62E55" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="32" rx="10" ry="2" fill="#9E213E" fillOpacity="0.16" />
          <g transform="rotate(-14 18 18)">
            {/* Chocolate bar */}
            <rect x="10.5" y="4.8" width="15" height="25.5" rx="2.4" fill={`url(#${id('choc')})`} />
            {/* Chocolate squares */}
            <rect x="12.2" y="6.6" width="5.1" height="4.4" rx="0.9" fill="#A66544" />
            <rect x="18.7" y="6.6" width="5.1" height="4.4" rx="0.9" fill="#A66544" />
            <rect x="12.2" y="12.2" width="5.1" height="4.4" rx="0.9" fill="#96583A" />
            <rect x="18.7" y="12.2" width="5.1" height="4.4" rx="0.9" fill="#96583A" />
            {/* Gold foil edge */}
            <path d="M10.2 16.5L13.5 18.2L17.5 16.4L21.8 18.3L25.8 16.6V19.6H10.2V16.5Z" fill="#F9D56E" />
            {/* Wrapper */}
            <path d="M10.2 18.4H25.8V28.6C25.8 29.8 24.8 30.8 23.6 30.8H12.4C11.2 30.8 10.2 29.8 10.2 28.6V18.4Z" fill={`url(#${id('wrap')})`} />
            <rect x="12.4" y="21.8" width="11.2" height="2" rx="1" fill="#FFFFFF" fillOpacity="0.45" />
          </g>
        </svg>
      )

    case 'Wine':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('bottle')} x1="9" y1="5" x2="19" y2="31" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6D2E46" />
              <stop offset="55%" stopColor="#4A192C" />
              <stop offset="100%" stopColor="#2E0E1B" />
            </linearGradient>
            <linearGradient id={id('wine-liq')} x1="21" y1="17" x2="29" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D63B5A" />
              <stop offset="100%" stopColor="#8E1632" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="32.5" rx="10.5" ry="2" fill="#4A192C" fillOpacity="0.16" />
          {/* Wine bottle */}
          <rect x="12.4" y="4.2" width="3.4" height="3.2" rx="0.8" fill="#C99449" />
          <path
            d="M12.4 7H15.8V11.2C15.8 12.2 18.6 13.6 18.6 16.5V29.5C18.6 30.9 17.5 32 16.1 32H12.1C10.7 32 9.6 30.9 9.6 29.5V16.5C9.6 13.6 12.4 12.2 12.4 11.2V7Z"
            fill={`url(#${id('bottle')})`}
          />
          <rect x="10.3" y="18.2" width="7.6" height="7.4" rx="1" fill="#FBF3E4" />
          <rect x="11.6" y="20.2" width="5" height="1.2" rx="0.6" fill="#9E2A45" />
          <rect x="12.2" y="22.4" width="3.8" height="1" rx="0.5" fill="#C9A87C" />
          <path d="M11.4 16.8V28.5" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.28" />
          {/* Wine glass */}
          <path d="M21.2 13.5H28.8L28.2 18.8C28 21.2 26.7 22.8 25 22.8C23.3 22.8 22 21.2 21.8 18.8L21.2 13.5Z" fill="#F3E8F0" stroke="#D5BDD0" strokeWidth="0.9" />
          <path d="M21.9 17.5H28.1L27.9 19C27.7 20.9 26.5 22.2 25 22.2C23.5 22.2 22.3 20.9 22.1 19L21.9 17.5Z" fill={`url(#${id('wine-liq')})`} />
          <path d="M25 22.8V30.5M22.2 31H27.8" stroke="#B69CB0" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )

    case 'Wheat':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('sack')} x1="8" y1="8" x2="28" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE196" />
              <stop offset="55%" stopColor="#F2BE5C" />
              <stop offset="100%" stopColor="#D49533" />
            </linearGradient>
            <linearGradient id={id('sack-top')} x1="12" y1="5" x2="24" y2="11" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5CA6E" />
              <stop offset="100%" stopColor="#D19232" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="32.2" rx="10.5" ry="2.1" fill="#A86E18" fillOpacity="0.16" />
          {/* Sack top ruffle */}
          <path d="M13 5.5C15 4.4 21 4.4 23 5.5L21.5 10.5H14.5L13 5.5Z" fill={`url(#${id('sack-top')})`} />
          {/* Sack body */}
          <path
            d="M13.5 10.4H22.5C26 13.8 27.6 19 27.2 25.4C26.9 29.2 24.4 31.6 20.8 31.6H15.2C11.6 31.6 9.1 29.2 8.8 25.4C8.4 19 10 13.8 13.5 10.4Z"
            fill={`url(#${id('sack')})`}
          />
          {/* Tie ribbon */}
          <rect x="13" y="9.5" width="10" height="2.4" rx="1.2" fill="#B56D1B" />
          {/* Wheat emblem */}
          <path d="M18 15.8V26.4" stroke="#8C5312" strokeWidth="1.4" strokeLinecap="round" />
          <ellipse cx="15.8" cy="18.2" rx="1.4" ry="2.2" transform="rotate(-32 15.8 18.2)" fill="#FFF3C7" />
          <ellipse cx="20.2" cy="18.2" rx="1.4" ry="2.2" transform="rotate(32 20.2 18.2)" fill="#FFF3C7" />
          <ellipse cx="15.6" cy="22.2" rx="1.4" ry="2.2" transform="rotate(-32 15.6 22.2)" fill="#FFF3C7" />
          <ellipse cx="20.4" cy="22.2" rx="1.4" ry="2.2" transform="rotate(32 20.4 22.2)" fill="#FFF3C7" />
        </svg>
      )

    case 'Leaf':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={id('cabbage-outer')} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#94E066" />
              <stop offset="60%" stopColor="#4BB543" />
              <stop offset="100%" stopColor="#267D33" />
            </radialGradient>
            <linearGradient id={id('cabbage-inner')} x1="12" y1="10" x2="24" y2="26" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C8F59A" />
              <stop offset="100%" stopColor="#5EC44E" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="31.8" rx="10.5" ry="2.2" fill="#1F6B2B" fillOpacity="0.16" />
          {/* Outer ruffled leaves */}
          <path
            d="M18 6.5C23.5 6.5 29.2 10.6 29.6 17.2C30 23.8 25.4 29.8 18 30C10.6 29.8 6 23.8 6.4 17.2C6.8 10.6 12.5 6.5 18 6.5Z"
            fill={`url(#${id('cabbage-outer')})`}
          />
          {/* Inner overlapping leaves */}
          <path
            d="M11 16.5C11.6 11.4 16.5 9.2 21.4 10.8C24.8 12 26.2 16 25.4 20.4C24.5 24.8 20.4 27 15.8 26.2C11.8 25.4 10.4 21 11 16.5Z"
            fill={`url(#${id('cabbage-inner')})`}
          />
          {/* Crisp light leaf veins */}
          <path d="M18 28.5V14.5M18 22.5L13.6 18.8M18 19.2L22.2 15.8" stroke="#ECFFD9" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.88" />
        </svg>
      )

    case 'Fish':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('fish-body')} x1="8" y1="11" x2="27" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7FD3FC" />
              <stop offset="55%" stopColor="#38A3E8" />
              <stop offset="100%" stopColor="#1D6EB8" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="30.5" rx="10" ry="2" fill="#1D6EB8" fillOpacity="0.15" />
          <path d="M25.5 18L31.2 12.2C31.8 15.2 31.8 20.8 31.2 23.8L25.5 18Z" fill="#2A8AD4" />
          <path
            d="M5.2 18C7.8 12.4 14.2 10.2 20.6 12C24.4 13.1 26.8 15.6 27.6 18C26.8 20.4 24.4 22.9 20.6 24C14.2 25.8 7.8 23.6 5.2 18Z"
            fill={`url(#${id('fish-body')})`}
          />
          <path d="M10.5 21.8C14.8 23.2 20.4 22.5 24.2 19.6" stroke="#E0F4FF" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.8" />
          <circle cx="10.8" cy="16.4" r="1.6" fill="#FFFFFF" />
          <circle cx="10.5" cy="16.4" r="0.8" fill="#14324D" />
        </svg>
      )

    case 'Package':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('box-front')} x1="8" y1="13" x2="28" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5C98E" />
              <stop offset="100%" stopColor="#CE8E46" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="32" rx="11" ry="2" fill="#9C6525" fillOpacity="0.16" />
          <path d="M18 6L29.5 12V24.5L18 30.5L6.5 24.5V12L18 6Z" fill={`url(#${id('box-front')})`} />
          <path d="M18 6L29.5 12L18 17.8L6.5 12L18 6Z" fill="#FCE0B4" />
          <path d="M18 17.8V30.5L29.5 24.5V12L18 17.8Z" fill="#BA7B34" fillOpacity="0.35" />
          <path d="M12.4 8.9L23.9 14.8V19.2L20.5 21V16.6L9 10.7L12.4 8.9Z" fill="#1FD37F" />
        </svg>
      )

    default:
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={id('basket')} x1="7" y1="15" x2="29" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#52CA8B" />
              <stop offset="100%" stopColor="#1B8251" />
            </linearGradient>
          </defs>
          <ellipse cx="18" cy="31.5" rx="10.5" ry="2" fill="#13613D" fillOpacity="0.16" />
          <circle cx="13.5" cy="13.5" r="3.6" fill="#F04A3E" />
          <circle cx="21.5" cy="13.8" r="3.4" fill="#F5A623" />
          <path d="M10.5 15.5L15 8.2M25.5 15.5L21 8.2" stroke="#13613D" strokeWidth="2" strokeLinecap="round" />
          <path d="M6.5 15.5H29.5L27.2 28.4C26.9 29.6 25.8 30.5 24.5 30.5H11.5C10.2 30.5 9.1 29.6 8.8 28.4L6.5 15.5Z" fill={`url(#${id('basket')})`} />
          <rect x="5.5" y="14.2" width="25" height="3.2" rx="1.6" fill="#2CA368" />
          <path d="M13.5 20.5V26.5M18 20.5V26.5M22.5 20.5V26.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.55" />
        </svg>
      )
  }
}
