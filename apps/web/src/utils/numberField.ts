/** Returns an Armenian error message for an invalid numeric input, or null when valid/empty. */
export function numberFieldError(
  value: string,
  { min, max, label }: { min: number; max?: number; label: string },
): string | null {
  const raw = String(value ?? '').trim()
  if (raw === '') return null
  const n = Number(raw)
  if (!Number.isFinite(n)) return `${label}՝ մուտքագրեք վավեր թիվ`
  if (n < min) return `${label}ը չի կարող փոքր լինել ${min}-ից`
  if (max !== undefined && n > max) return `${label}ը չի կարող մեծ լինել ${max}-ից`
  return null
}

export const STOCK_INTEGER_MESSAGE = 'Պահեստի մնացորդը պետք է լինի ամբողջ թիվ'

/** Stock of piece-counted products: only non-negative whole numbers are valid. */
export function stockFieldError(value: string): string | null {
  const raw = String(value ?? '').trim()
  if (raw === '') return null
  const n = Number(raw)
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return STOCK_INTEGER_MESSAGE
  return null
}
