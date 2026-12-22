/** Normalizes Armenian numbers (+374 91 234567, 91234567, ...) to 0XXXXXXXX. */
export function normalizeArmenianPhone(input: string): string {
  let digits = String(input ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('3740') && digits.length === 12) digits = digits.slice(3)
  else if (digits.startsWith('374') && digits.length === 11) digits = `0${digits.slice(3)}`
  else if (digits.length === 8) digits = `0${digits}`
  return digits
}

export function isValidArmenianPhone(input: string): boolean {
  const n = normalizeArmenianPhone(input)
  if (!/^0[1-9]\d{7}$/.test(n)) return false
  return !/^(\d)\1+$/.test(n.slice(1))
}

export const PHONE_ERROR_MESSAGE =
  'Մուտքագրեք վավեր հեռախոսահամար (օր.՝ 091234567 կամ +374 91 234567)'
