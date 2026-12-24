export function scrubResetTokenFromUrl(
  loc?: Pick<Location, 'pathname' | 'search' | 'hash'>,
  hist?: Pick<History, 'replaceState' | 'state'>,
): boolean {
  const targetLoc = loc ?? (typeof window !== 'undefined' ? window.location : undefined)
  const targetHist = hist ?? (typeof window !== 'undefined' ? window.history : undefined)
  if (!targetLoc || !targetHist) return false

  const params = new URLSearchParams(targetLoc.search)
  if (!params.has('token')) return false

  params.delete('token')
  const remaining = params.toString()
  const cleanUrl = `${targetLoc.pathname}${remaining ? `?${remaining}` : ''}${targetLoc.hash || ''}`
  targetHist.replaceState(targetHist.state ?? null, '', cleanUrl)
  return true
}
