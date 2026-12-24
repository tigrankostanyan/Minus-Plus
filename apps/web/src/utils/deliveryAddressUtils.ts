import type { OrderLocation } from '~/types/shop'
import {
  EXPLICIT_PREFIX_RE,
  KNOWN_ARMENIAN_CITIES,
  MANUAL_DETAIL_SEGMENT_RE,
  SETTLEMENT_PREFIX_RE,
  SETTLEMENT_SUFFIX_RE,
  STREET_NAME_MARKER_RE,
  STREET_OR_PLACE_MARKER_RE,
  TRANSLITERATION_MAP,
} from './deliverySettlementData'

export type SettlementSignal =
  | { kind: 'none' }
  | { kind: 'served'; matchedZone: string; rawLabel?: string }
  | { kind: 'outside'; detectedLabel: string }

function escapeRegExp(str: string): string {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function normalizeAddressText(raw: string): string {
  return String(raw || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[․։]/g, '.')
    .replace(/եւ/g, 'և')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeSettlementToken(raw: string): string {
  const token = normalizeAddressText(raw)
    .replace(SETTLEMENT_PREFIX_RE, '')
    .replace(SETTLEMENT_SUFFIX_RE, '')
    .replace(/^[.,;\s]+|[.,;\s]+$/g, '')
    .trim()
  const compact = token.replace(/\s+/g, '')
  return TRANSLITERATION_MAP[token] ?? TRANSLITERATION_MAP[compact] ?? token
}

export function matchServedZone(query: string | null | undefined, zones: string[]): string | null {
  const token = normalizeSettlementToken(query ?? '')
  if (!token || token.length < 2 || !Array.isArray(zones)) return null
  return zones.find((z) => normalizeSettlementToken(z) === token) ?? null
}

function findOutsideCityMatch(text: string, zones: string[], segments: string[]): string | null {
  const normalized = normalizeAddressText(text)
  const servedTokens = new Set(zones.map(normalizeSettlementToken))
  const seg0 = segments[0] ? normalizeAddressText(segments[0]) : ''
  const seg1 = segments[1] ? normalizeAddressText(segments[1]) : ''
  const seg0Token = normalizeSettlementToken(segments[0] || '')

  for (const city of KNOWN_ARMENIAN_CITIES) {
    if (servedTokens.has(city.key)) continue
    for (const alias of city.aliases) {
      const escaped = escapeRegExp(alias)
      if (city.streetNameGuard) {
        const prefixedRe = new RegExp(`(?:^|[\\s,.;])(?:քաղաք|ք\\.|city|town|г\\.)\\s*${escaped}(?=$|[\\s,.;])`, 'i')
        if (prefixedRe.test(normalized)) return city.label
        if (seg0Token === alias && !STREET_OR_PLACE_MARKER_RE.test(seg0) && Boolean(seg1) && STREET_NAME_MARKER_RE.test(seg1)) {
          return city.label
        }
        continue
      }
      const re = new RegExp(`(?:^|[\\s,.;])(?:քաղաք|ք\\.|գյուղ|գ\\.|city|town|village|г\\.|с\\.)?\\s*${escaped}(?=$|[\\s,.;])`, 'i')
      if (re.test(normalized)) return city.label
    }
  }
  return null
}

export function extractAddressSettlementSignal(address: string, zones: string[]): SettlementSignal {
  const trimmed = String(address || '').trim()
  if (!trimmed) return { kind: 'none' }
  const segments = trimmed.split(',').map((s) => s.trim()).filter(Boolean)
  const seg0 = segments[0] || ''
  const seg1 = segments[1] || ''

  const outsideCity = findOutsideCityMatch(trimmed, zones, segments)
  if (outsideCity) return { kind: 'outside', detectedLabel: outsideCity }

  const seg0Match = matchServedZone(seg0, zones)
  if (seg0Match) return { kind: 'served', matchedZone: seg0Match, rawLabel: seg0 }

  const explicitMatch = trimmed.match(EXPLICIT_PREFIX_RE)
  if (explicitMatch) {
    const candidate = explicitMatch[1]!.trim().split(/\s+/).slice(0, 2).join(' ')
    const candidateZone = matchServedZone(candidate, zones)
    if (!candidateZone && normalizeSettlementToken(candidate).length >= 2) {
      return { kind: 'outside', detectedLabel: candidate }
    }
    if (candidateZone) return { kind: 'served', matchedZone: candidateZone, rawLabel: candidate }
  }

  if (seg0 && seg1 && !/\d/.test(seg0) && !STREET_OR_PLACE_MARKER_RE.test(seg0) && STREET_NAME_MARKER_RE.test(seg1)) {
    const firstZone = matchServedZone(seg0, zones)
    if (firstZone) return { kind: 'served', matchedZone: firstZone, rawLabel: seg0 }
    if (normalizeSettlementToken(seg0).length >= 2) return { kind: 'outside', detectedLabel: seg0 }
  }

  return { kind: 'none' }
}

export function extractLocationSettlementSignal(
  location: OrderLocation | null | undefined,
  zones: string[],
): SettlementSignal {
  const trimmed = String(location?.resolvedAddress || '').trim()
  if (!trimmed) return { kind: 'none' }
  const segments = trimmed.split(',').map((s) => s.trim()).filter(Boolean)
  for (const seg of segments) {
    const served = matchServedZone(seg, zones)
    if (served) return { kind: 'served', matchedZone: served }
  }
  const outsideCity = findOutsideCityMatch(trimmed, zones, segments)
  if (outsideCity) return { kind: 'outside', detectedLabel: outsideCity }
  const first = segments[0] || ''
  if (first && !/\d/.test(first) && !STREET_OR_PLACE_MARKER_RE.test(first)) {
    return { kind: 'outside', detectedLabel: first }
  }
  return { kind: 'none' }
}

export function stripRedundantDistrictPrefix(address: string, district?: string | null): string {
  let rest = String(address || '').trim()
  const targetToken = normalizeSettlementToken(district || '')
  if (!rest || !targetToken) return rest

  for (let i = 0; i < 4; i++) {
    const commaIdx = rest.indexOf(',')
    if (commaIdx !== -1) {
      const head = rest.slice(0, commaIdx).trim()
      if (normalizeSettlementToken(head) === targetToken) {
        rest = rest.slice(commaIdx + 1).trim()
        continue
      }
    } else if (normalizeSettlementToken(rest) === targetToken) {
      return ''
    }
    break
  }
  return rest
}

export function normalizeOrderAddress(address: string, district?: string | null): string {
  const trimmed = String(address || '').trim()
  const stripped = stripRedundantDistrictPrefix(trimmed, district)
  return stripped.length >= 2 ? stripped : trimmed
}

export function formatOrderFullAddress(district?: string | null, address?: string | null): string {
  const cleanDistrict = String(district || '').trim()
  const cleanRest = stripRedundantDistrictPrefix(String(address || ''), cleanDistrict)
  if (cleanDistrict && cleanRest) return `${cleanDistrict}, ${cleanRest}`
  return cleanDistrict || cleanRest || String(address || '').trim()
}

export function mergeMapSuggestionWithManualAddress(
  manualAddress: string,
  suggestionAddress: string,
  matchedZone?: string | null,
): string {
  const cleanSuggestion = matchedZone
    ? stripRedundantDistrictPrefix(suggestionAddress, matchedZone)
    : suggestionAddress.trim()
  const base = cleanSuggestion || suggestionAddress.trim()
  if (!base) return manualAddress.trim()

  const normalizedBase = normalizeAddressText(base)
  const manualSegments = String(manualAddress || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const extraDetails = manualSegments.filter((seg) => {
    if (!MANUAL_DETAIL_SEGMENT_RE.test(seg)) return false
    const key = normalizeAddressText(seg).split(/\s+/)[0] || ''
    return key.length >= 2 && !normalizedBase.includes(normalizeAddressText(seg)) && !normalizedBase.includes(key)
  })
  return extraDetails.length > 0 ? `${base}, ${extraDetails.join(', ')}` : base
}
