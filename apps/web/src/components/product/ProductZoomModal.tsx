import { ModalDialog } from '~/components/common/ModalDialog'
import { ZoomThumbnails } from './zoom/ZoomThumbnails'
import { ZoomToolbar } from './zoom/ZoomToolbar'
import { ZoomViewport } from './zoom/ZoomViewport'
import { useZoomController } from './zoom/useZoomController'

interface ProductZoomModalProps {
  open: boolean
  name: string
  images: string[]
  activeIndex: number
  onIndexChange: (idx: number) => void
  onClose: () => void
}

export function ProductZoomModal({
  open,
  name,
  images,
  activeIndex,
  onIndexChange,
  onClose,
}: ProductZoomModalProps) {
  const zoom = useZoomController({
    open,
    slideCount: images.length,
    activeIndex,
    onIndexChange,
  })

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      ariaLabel={name}
      overlayClassName="bg-black/88 backdrop-blur-md"
      frameClassName="flex flex-col items-center justify-center p-3 min-[380px]:p-4 sm:p-6"
      contentClassName="relative flex h-full w-full flex-col items-center justify-center pt-12 sm:pt-14"
      onKeyDown={zoom.handleKeyDown}
    >
      <ZoomToolbar
        name={name}
        activeIndex={activeIndex}
        totalCount={images.length}
        displayScale={zoom.displayScale}
        onZoomStep={zoom.handleDesktopZoomStep}
        onClose={onClose}
      />

      <ZoomViewport
        name={name}
        images={images}
        activeIndex={activeIndex}
        scale={zoom.scale}
        offset={zoom.offset}
        dragX={zoom.dragX}
        isDraggingSlide={zoom.isDraggingSlide}
        isZoomInteracting={zoom.isZoomInteracting}
        settleDurationMs={zoom.settleDurationMs}
        settleEasing={zoom.settleEasing}
        trackTransitionReady={zoom.trackTransitionReady}
        stageRef={zoom.stageRef}
        imgRef={zoom.imgRef}
        didMouseDragRef={zoom.didMouseDragRef}
        onClose={onClose}
        onGoPrev={zoom.goPrev}
        onGoNext={zoom.goNext}
        onCycleDesktopZoom={zoom.cycleDesktopZoom}
        onMouseDown={zoom.handleMouseDown}
        onTouchStart={zoom.handleTouchStart}
        onTouchMove={zoom.handleTouchMove}
        onTouchEnd={zoom.handleTouchEnd}
      />

      <ZoomThumbnails
        open={open}
        name={name}
        images={images}
        activeIndex={activeIndex}
        onSelect={zoom.selectSlide}
      />
    </ModalDialog>
  )
}
