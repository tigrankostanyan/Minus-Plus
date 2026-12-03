export function formatDram(amount?: number | null): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0
  const rounded = Math.round(safe)
  return `${rounded.toLocaleString('en-US')}\u00A0֏`
}

export function calcDiscountPercent(price: number, oldPrice?: number): number {
  if (!oldPrice || oldPrice <= price) return 0
  return Math.round(((oldPrice - price) / oldPrice) * 100)
}

export interface PackMeasure {
  value: number
  unitGroup: 'mass' | 'vol' | 'count' | 'other'
}

export function parsePackMeasure(label: string): PackMeasure {
  const match = label.trim().match(/(\d+(?:[.,]\d+)?)\s*(կգ|գ|մլ|լ|հատ)/i)
  if (!match) return { value: 0, unitGroup: 'other' }

  const rawValue = Number.parseFloat(match[1].replace(',', '.'))
  if (!Number.isFinite(rawValue) || rawValue <= 0) return { value: 0, unitGroup: 'other' }

  const unit = match[2].toLowerCase()
  if (unit === 'կգ') return { value: rawValue * 1000, unitGroup: 'mass' }
  if (unit === 'գ') return { value: rawValue, unitGroup: 'mass' }
  if (unit === 'լ') return { value: rawValue * 1000, unitGroup: 'vol' }
  if (unit === 'մլ') return { value: rawValue, unitGroup: 'vol' }
  if (unit === 'հատ') return { value: rawValue, unitGroup: 'count' }

  return { value: 0, unitGroup: 'other' }
}

export function getDefaultPack(product: { unit: string; packOptions: string[] }): string {
  const matched = product.packOptions.find(
    (pack) => pack === product.unit || product.unit.startsWith(`${pack} `),
  )
  return matched ?? product.packOptions[0] ?? product.unit
}

export function getPackPrice(
  basePrice: number,
  baseUnit: string,
  packOptions: string[],
  selectedPack?: string,
): number {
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
