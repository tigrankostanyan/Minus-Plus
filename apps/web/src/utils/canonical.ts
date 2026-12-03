const ENV_SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/+$/, '')

export function buildCanonicalUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  if (ENV_SITE_URL) return `${ENV_SITE_URL}${cleanPath}`
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${cleanPath}`
  }
  return cleanPath
}
