const DEFAULT_BRAND_NAME = 'Plus-Minus'

export function extractBrandName(companyName?: string | null): string {
  const raw = (companyName || '').trim()
  if (!raw) return DEFAULT_BRAND_NAME

  const quotedMatch = raw.match(/[«"“]([^»"”]+)[»"”]/)
  if (quotedMatch?.[1]?.trim()) {
    return quotedMatch[1].trim()
  }

  const cleaned = raw.replace(/\s*(առցանց\s+)?սուպերմարկետ$/i, '').trim()

  return cleaned || raw
}
