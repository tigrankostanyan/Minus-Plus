import { lazy, Suspense, useEffect, useState } from 'react'
import { Info, Truck, X } from 'lucide-react'
import { ModalDialog } from '~/components/common/ModalDialog'
import { useStoreConfig } from '~/context/StoreConfigContext'
import {
  closeInfoModal,
  setInfoModalTab,
  useInfoModalTab,
  type InfoModalTab,
} from '~/store/infoModalStore'
import { useLiveSiteLogoUrl } from '~/store/siteLogoStore'

const AboutTab = lazy(() => import('./info-modal/AboutTab').then((m) => ({ default: m.AboutTab })))
const DeliveryTab = lazy(() =>
  import('./info-modal/DeliveryTab').then((m) => ({ default: m.DeliveryTab })),
)

export type { InfoModalTab }

const INFO_TABS = [
  { id: 'about' as const, shortLabel: 'Մեր մասին', fullLabel: 'Մեր մասին', icon: Info },
  { id: 'delivery' as const, shortLabel: 'Առաքում', fullLabel: 'Առաքում', icon: Truck },
]

export function InfoModal() {
  const tab = useInfoModalTab()
  const { logoUrl } = useStoreConfig()
  const liveLogoUrl = useLiveSiteLogoUrl()
  const resolvedLogoSrc = (liveLogoUrl !== undefined ? liveLogoUrl : logoUrl) || null
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null)
  const [renderedTab, setRenderedTab] = useState<InfoModalTab>('about')

  useEffect(() => {
    if (tab) {
      setRenderedTab(tab)
    }
  }, [tab])

  const activeTab = tab ?? renderedTab
  const showLogoImg = Boolean(resolvedLogoSrc && failedLogoSrc !== resolvedLogoSrc)

  return (
    <ModalDialog
      open={Boolean(tab)}
      onClose={closeInfoModal}
      ariaLabel="Տեղեկատվություն"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl sm:max-h-[88dvh]"
      >
        <div className="shrink-0 border-b border-[#F0F4F2] px-3.5 pb-3 pt-3.5 sm:px-6 sm:pb-3.5 sm:pt-5">
          <div className="flex items-center justify-between gap-2">
            {showLogoImg ? (
              <img
                src={resolvedLogoSrc!}
                alt="Plus-Minus Սուպերմարկետ"
                width={240}
                height={120}
                decoding="async"
                draggable={false}
                onError={() => {
                  if (resolvedLogoSrc) setFailedLogoSrc(resolvedLogoSrc)
                }}
                className="h-8 w-auto select-none object-contain sm:h-9"
              />
            ) : (
              <span className="select-none text-lg font-extrabold tracking-[-0.03em] text-[#0E9F5A]">
                Plus-Minus
              </span>
            )}
            <button
              type="button"
              onClick={closeInfoModal}
              aria-label="Փակել"
              className="shrink-0 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-[#253D4E]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-2.5 flex gap-1.5 rounded-2xl bg-[#F4F8F6] p-1 sm:flex-wrap sm:bg-transparent sm:p-0">
            {INFO_TABS.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setInfoModalTab(item.id)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:flex-initial sm:py-1.5 ${
                    active
                      ? 'bg-white text-[#0E9F5A] shadow-xs sm:bg-[#DEF9EC] sm:shadow-none'
                      : 'text-[#4B5862] hover:text-[#253D4E] sm:bg-[#F8FAF9]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.fullLabel}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="pm-thin-scroll flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          <Suspense fallback={null}>
            {activeTab === 'about' && <AboutTab />}
            {activeTab === 'delivery' && <DeliveryTab />}
          </Suspense>
        </div>
      </div>
    </ModalDialog>
  )
}
