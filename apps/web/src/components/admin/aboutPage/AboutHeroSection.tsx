import type { ChangeEvent, RefObject } from 'react'
import { Camera, CheckCircle2, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { INPUT_CLASS, LABEL_CLASS, SectionTag } from './shared'

interface AboutHeroSectionProps {
  eyebrow: string
  onEyebrowChange: (value: string) => void
  title: string
  onTitleChange: (value: string) => void
  description: string
  onDescriptionChange: (value: string) => void
  previewHeroImage: string
  hasCustomAboutImage: boolean
  uploadingImage: boolean
  imageInputRef: RefObject<HTMLInputElement | null>
  onImageChange: (e: ChangeEvent<HTMLInputElement>) => Promise<void>
  onDeleteImage: () => Promise<void>
}

export function AboutHeroSection({
  eyebrow,
  onEyebrowChange,
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  previewHeroImage,
  hasCustomAboutImage,
  uploadingImage,
  imageInputRef,
  onImageChange,
  onDeleteImage,
}: AboutHeroSectionProps) {
  return (
    <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <SectionTag number="1" title="Գլխավոր բաժին — էջի վերևի հատվածը և նկարը" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-4 lg:col-span-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Վերևի պիտակ</label>
              <input
                type="text"
                value={eyebrow}
                onChange={(e) => onEyebrowChange(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Գլխավոր վերնագիր</label>
              <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Հիմնական տեքստ</label>
            <textarea
              rows={9}
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Գրեք ձեր խանութի մասին պատմությունը․ յուրաքանչյուր նոր տողը կցուցադրվի որպես առանձին պարբերություն։"
              className={`${INPUT_CLASS} leading-relaxed`}
            />
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Յուրաքանչյուր նոր տողը կայքում ցուցադրվում է որպես առանձին պարբերություն։
            </p>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-6">
          <label className={LABEL_CLASS}>Գլխավոր նկար</label>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => void onImageChange(e)}
            className="hidden"
          />

          <div className="group/aboutimg relative overflow-hidden rounded-2xl border border-[#E6ECE9] bg-[#F4F8F6]">
            <img
              src={previewHeroImage}
              alt="«Մեր մասին» էջի նկար"
              className="h-[260px] w-full object-cover sm:h-[320px]"
            />

            <span className="absolute top-3 left-3 rounded-full bg-black/55 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              {hasCustomAboutImage ? 'Ձեր վերբեռնած նկարը' : 'Լռելյայն նկար'}
            </span>

            <button
              type="button"
              disabled={uploadingImage}
              onClick={() => imageInputRef.current?.click()}
              className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-black/0 transition-colors duration-200 group-hover/aboutimg:bg-black/35 active:scale-100"
            >
              <span className="flex scale-95 items-center gap-2 rounded-xl bg-white/95 px-4 py-2.5 text-xs font-bold text-[#1A2433] opacity-0 shadow-lg transition-all duration-200 group-hover/aboutimg:scale-100 group-hover/aboutimg:opacity-100">
                {uploadingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#10B468]" />
                ) : (
                  <Camera className="h-4 w-4 text-[#10B468]" />
                )}
                <span>{uploadingImage ? 'Վերբեռնվում է...' : 'Փոխել նկարը'}</span>
              </span>
            </button>

            <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl border border-white/80 bg-white/95 p-2.5 shadow-sm backdrop-blur-md">
              <div className="grid grid-cols-2 gap-2 divide-x divide-[#EAEFEC]">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E7FCF2] text-[#0E9F5A]">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] text-[#64747D]">
                      Ամենօրյա վերահսկողություն
                    </p>
                    <p className="truncate text-[11px] font-bold text-[#17252D]">
                      100% ստուգված թարմություն
                    </p>
                  </div>
                </div>
                <div className="flex items-center pl-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[10px] text-[#64747D]">Անվճար առաքում</p>
                    <p className="truncate text-[11px] font-bold text-[#0E9F5A]">
                      Ավտոմատ կոնտակտներից
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[#64748B]">
              PNG, WebP, JPG, GIF (մինչև 10 ՄԲ)։ Պահպանվում է անմիջապես։
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#BCE3C9] bg-[#F3FBF7] px-3.5 py-1.5 text-xs font-bold text-[#18754B] transition-colors hover:bg-[#DEF9EC] disabled:opacity-60"
              >
                {uploadingImage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                <span>{uploadingImage ? 'Վերբեռնվում է...' : 'Փոխել նկարը'}</span>
              </button>
              {hasCustomAboutImage && (
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => void onDeleteImage()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Հեռացնել</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
