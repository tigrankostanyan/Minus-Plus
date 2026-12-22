import { useId, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { validateImageFile } from '~/utils/imageFile'
import { ADMIN_INPUT_CLASS } from '../controls/styles'

export function ImageUploadField({
  label,
  previewUrl,
  imageUrl,
  onImageUrlChange,
  onFileChange,
  onClearFile,
  selectedFileName,
}: {
  label: string
  previewUrl?: string
  imageUrl: string
  onImageUrlChange: (url: string) => void
  onFileChange: (file: File | null) => void
  onClearFile?: () => void
  selectedFileName?: string | null
}) {
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  const handleClear = () => {
    setFileError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    onClearFile?.()
  }

  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold text-[#374151]">{label}</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Նախադիտում"
              className="h-full w-full object-cover"
            />
          ) : (
            <ImagePlus className="h-6 w-6 text-[#9CA3AF]" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-1.5 text-xs font-semibold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Ընտրել նկար համակարգչից</span>
            </label>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null
                const fileProblem = file ? validateImageFile(file) : null
                if (fileProblem) {
                  setFileError(fileProblem)
                  e.target.value = ''
                  onFileChange(null)
                  return
                }
                setFileError(null)
                onFileChange(file)
              }}
            />
            {selectedFileName && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3F4F6] px-2 py-1 text-[11px] font-medium text-[#374151]">
                <span className="max-w-[160px] truncate">{selectedFileName}</span>
                {onClearFile && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-[#6B7280] hover:text-rose-600"
                    aria-label="Հեռացնել ընտրված ֆայլը"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            )}
          </div>
          {fileError && <p className="text-[11px] font-semibold text-rose-600">{fileError}</p>}
          <input
            type="text"
            inputMode="url"
            value={imageUrl}
            onChange={(e) => onImageUrlChange(e.target.value)}
            placeholder="Կամ տեղադրեք նկարի հղում (https://... կամ /images/...)"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  )
}
