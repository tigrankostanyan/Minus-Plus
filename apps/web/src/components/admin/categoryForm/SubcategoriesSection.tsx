import type { Dispatch, SetStateAction } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { slugifyArmenian } from '../ProductFormModal'

export interface SubFormItem {
  name: string
  slug: string
  subcategories: Array<{ name: string; slug: string }>
}

export function SubcategoriesSection({
  subcategories,
  setSubcategories,
}: {
  subcategories: SubFormItem[]
  setSubcategories: Dispatch<SetStateAction<SubFormItem[]>>
}) {
  return (
    <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#374151]">Ենթակատեգորիաներ</span>
        <button
          type="button"
          onClick={() =>
            setSubcategories((prev) => [
              ...prev,
              { name: '', slug: '', subcategories: [] },
            ])
          }
          className="inline-flex items-center gap-1 rounded-lg bg-[#E6FCF1] px-2.5 py-1 text-[11px] font-semibold text-[#0E9F5A] hover:bg-[#E6FCF1]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Ավելացնել</span>
        </button>
      </div>

      {subcategories.length === 0 ? (
        <p className="text-xs text-[#6B7280]">Ենթակատեգորիաներ չկան</p>
      ) : (
        <div className="space-y-2.5">
          {subcategories.map((sub, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={sub.name}
                  onChange={(e) => {
                    const val = e.target.value
                    setSubcategories((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              name: val,
                              slug: item.slug || slugifyArmenian(val),
                            }
                          : item,
                      ),
                    )
                  }}
                  placeholder="Անվանում (օր․ Պանիր և կարագ)"
                  className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#10B468]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSubcategories((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              subcategories: [
                                ...item.subcategories,
                                { name: '', slug: '' },
                              ],
                            }
                          : item,
                      ),
                    )
                  }
                  title="Ավելացնել ներքին ենթաբաժին"
                  className="rounded-lg bg-[#F1F5F9] px-2 py-1.5 text-[10px] font-semibold text-[#475569] hover:bg-[#E2E8F0]"
                >
                  + Ներքին
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSubcategories((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Հեռացնել ենթակատեգորիան"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {sub.subcategories.length > 0 && (
                <div className="ml-5 space-y-1.5 border-l-2 border-[#E2E8F0] pl-3">
                  {sub.subcategories.map((child, cIdx) => (
                    <div key={cIdx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={child.name}
                        onChange={(e) => {
                          const val = e.target.value
                          setSubcategories((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    subcategories: item.subcategories.map((c, ci) =>
                                      ci === cIdx
                                        ? {
                                            name: val,
                                            slug: c.slug || slugifyArmenian(val),
                                          }
                                        : c,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }}
                        placeholder="Ներքին ենթաբաժին"
                        className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] outline-none focus:border-[#10B468]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSubcategories((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    subcategories: item.subcategories.filter(
                                      (_, ci) => ci !== cIdx,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        className="rounded-lg p-1 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Հեռացնել ներքին ենթաբաժինը"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
