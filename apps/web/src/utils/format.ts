export function formatDram(amount?: number | null): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0
  const rounded = Math.round(safe)
  return `${rounded.toLocaleString('en-US')}\u00A0֏`
}

/** Canonical free-delivery wording used everywhere on the site. */
export function freeDeliveryCondition(threshold: number): string {
  return `${formatDram(threshold)} և ավելի արժեքով պատվերների դեպքում`
}

export function freeDeliveryText(threshold: number): string {
  return `Անվճար առաքում՝ ${freeDeliveryCondition(threshold)}`
}

export function calcDiscountPercent(price: number, oldPrice?: number): number {
  if (!oldPrice || oldPrice <= price) return 0
  return Math.round(((oldPrice - price) / oldPrice) * 100)
}

export interface PackMeasure {
  value: number
  unitGroup: 'mass' | 'vol' | 'count' | 'roll' | 'length' | 'bunch' | 'packet' | 'other'
}

const PACK_MEASURE_RE =
  /(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(կգ|գլան|գ|մլ|մ|լ|հատ|կապ|փաթեթ)(?![\p{L}\d])/iu

export function parsePackMeasure(label: string): PackMeasure {
  const match = label.trim().match(PACK_MEASURE_RE)
  if (!match) return { value: 0, unitGroup: 'other' }

  const multiplier = match[1] ? Number.parseInt(match[1], 10) : 1
  const rawValue = Number.parseFloat(match[2].replace(',', '.'))
  if (
    !Number.isFinite(multiplier) ||
    multiplier <= 0 ||
    !Number.isFinite(rawValue) ||
    rawValue <= 0
  ) {
    return { value: 0, unitGroup: 'other' }
  }

  const total = multiplier * rawValue
  const unit = match[3].toLowerCase()
  if (unit === 'կգ') return { value: total * 1000, unitGroup: 'mass' }
  if (unit === 'գ') return { value: total, unitGroup: 'mass' }
  if (unit === 'լ') return { value: total * 1000, unitGroup: 'vol' }
  if (unit === 'մլ') return { value: total, unitGroup: 'vol' }
  if (unit === 'հատ') return { value: total, unitGroup: 'count' }
  if (unit === 'գլան') return { value: total, unitGroup: 'roll' }
  if (unit === 'մ') return { value: total, unitGroup: 'length' }
  if (unit === 'կապ') return { value: total, unitGroup: 'bunch' }
  if (unit === 'փաթեթ') return { value: total, unitGroup: 'packet' }

  return { value: 0, unitGroup: 'other' }
}

function getNormalizedTrailingUnit(label: string): string {
  const match = label.trim().match(/^\d+(?:[.,]\d+)?\s*(.+)$/u)
  return match ? match[1].trim().toLowerCase() : ''
}

export function arePacksCompatible(baseUnit: string, candidatePack: string): boolean {
  const cleanBase = String(baseUnit || '').trim()
  const cleanCandidate = String(candidatePack || '').trim()
  if (!cleanCandidate) return false
  if (!cleanBase || cleanCandidate === cleanBase) return true

  const baseMeasure = parsePackMeasure(cleanBase)
  const candidateMeasure = parsePackMeasure(cleanCandidate)

  if (baseMeasure.unitGroup !== 'other') {
    return candidateMeasure.value > 0 && candidateMeasure.unitGroup === baseMeasure.unitGroup
  }

  const baseTrailing = getNormalizedTrailingUnit(cleanBase)
  const candidateTrailing = getNormalizedTrailingUnit(cleanCandidate)
  return Boolean(baseTrailing && candidateTrailing && baseTrailing === candidateTrailing)
}

export function filterCompatiblePackOptions(
  baseUnit: string,
  packOptions: string[] | undefined,
): string[] {
  const cleanBase = String(baseUnit || '').trim()
  const list = Array.isArray(packOptions) ? packOptions : []
  const seen = new Set<string>()
  const result: string[] = []

  for (const raw of list) {
    const clean = typeof raw === 'string' ? raw.trim() : ''
    if (!clean || seen.has(clean)) continue
    if (!cleanBase || arePacksCompatible(cleanBase, clean)) {
      seen.add(clean)
      result.push(clean)
    }
  }

  if (cleanBase && !seen.has(cleanBase)) {
    result.unshift(cleanBase)
  }

  return result
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function formatDescriptionForPack(
  description: string,
  baseUnit: string,
  selectedPack: string,
): string {
  const cleanBase = String(baseUnit || '').trim()
  const cleanPack = String(selectedPack || '').trim()
  if (!description || !cleanBase || !cleanPack || cleanBase === cleanPack) {
    return description
  }

  const pattern = new RegExp(
    `(?<![\\p{L}\\d/])(?<!/\\s*)${escapeRegExp(cleanBase)}(?![\\p{L}\\d])`,
    'gu',
  )

  return description
    .split(/(<[^>]+>)/g)
    .map((part) => {
      if (part.startsWith('<') && part.endsWith('>')) return part
      return part.replace(pattern, cleanPack)
    })
    .join('')
}

export function getDefaultPack(product: { unit: string; packOptions: string[] }): string {
  const matched = product.packOptions.find(
    (pack) => pack === product.unit || product.unit.startsWith(`${pack} `),
  )
  return matched ?? product.packOptions[0] ?? product.unit
}

export function getPackMultiplier(
  baseUnit: string,
  packOptions: string[],
  selectedPack?: string,
): number {
  const basePack = getDefaultPack({ unit: baseUnit, packOptions })
  if (!selectedPack || selectedPack === basePack) return 1
  const baseMeasure = parsePackMeasure(basePack)
  const targetMeasure = parsePackMeasure(selectedPack)
  if (
    baseMeasure.value > 0 &&
    targetMeasure.value > 0 &&
    baseMeasure.unitGroup !== 'other' &&
    baseMeasure.unitGroup === targetMeasure.unitGroup
  ) {
    return targetMeasure.value / baseMeasure.value
  }
  return 1
}

/** Base-unit stock consumed by `quantity` packs. Mirrors the server's getPackStockUnits. */
export function getPackStockUnits(
  quantity: number,
  baseUnit: string,
  packOptions: string[],
  selectedPack?: string,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0
  const ratio = getPackMultiplier(baseUnit, packOptions, selectedPack)
  return Math.max(1, Math.ceil(quantity * ratio - 1e-9))
}

/** Largest pack quantity whose stock consumption fits in `remainingUnits`. */
export function getMaxPackQuantity(
  remainingUnits: number,
  baseUnit: string,
  packOptions: string[],
  selectedPack?: string,
): number {
  if (!Number.isFinite(remainingUnits) || remainingUnits <= 0) return 0
  const ratio = getPackMultiplier(baseUnit, packOptions, selectedPack)
  if (ratio <= 0) return 0
  let q = Math.max(0, Math.floor(remainingUnits / ratio + 1e-9))
  while (q > 0 && getPackStockUnits(q, baseUnit, packOptions, selectedPack) > remainingUnits) q--
  return q
}

export function getPackPrice(
  basePrice: number,
  baseUnit: string,
  packOptions: string[],
  selectedPack?: string,
): number {
  if (!Number.isFinite(basePrice) || basePrice <= 0) return 0
  const basePack = getDefaultPack({ unit: baseUnit, packOptions })
  if (!selectedPack || selectedPack === basePack) return basePrice

  const baseMeasure = parsePackMeasure(basePack)
  const targetMeasure = parsePackMeasure(selectedPack)

  if (
    baseMeasure.value > 0 &&
    targetMeasure.value > 0 &&
    baseMeasure.unitGroup !== 'other' &&
    baseMeasure.unitGroup === targetMeasure.unitGroup
  ) {
    const ratio = targetMeasure.value / baseMeasure.value
    return Math.max(10, Math.round((basePrice * ratio) / 10) * 10)
  }

  return basePrice
}
