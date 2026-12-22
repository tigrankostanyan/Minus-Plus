export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_EXT = /\.(jpe?g|png|webp|gif)$/i

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024

/** Returns an Armenian error message, or null when the file is acceptable. */
export function validateImageFile(file: File): string | null {
  const typeOk = ALLOWED_IMAGE_TYPES.includes(file.type)
  const extOk = ALLOWED_EXT.test(file.name)
  if (!typeOk && !(file.type === '' && extOk)) {
    return 'Ֆայլի ձևաչափը չի աջակցվում։ Ընտրեք JPG, PNG, WebP կամ GIF նկար։'
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Ֆայլի չափը չպետք է գերազանցի 10 ՄԲ-ը'
  }
  return null
}
