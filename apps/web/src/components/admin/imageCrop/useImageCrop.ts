import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type MutableRefObject,
  type PointerEvent,
} from 'react'
import { validateImageFile } from '~/utils/imageFile'
import {
  exportCroppedCanvas,
  getBaseDims,
  getContainZoom,
  type Size,
} from './cropGeometry'

export function useImageCrop({
  aspectRatio,
  outputWidth,
  outputHeight,
  sourceUrl,
  onFileSelected,
  onTransformChange,
  exportRef,
}: {
  aspectRatio: number
  outputWidth: number
  outputHeight: number
  sourceUrl: string
  onFileSelected: (file: File) => void
  onTransformChange: (dirty: boolean) => void
  exportRef: MutableRefObject<(() => Promise<File | null>) | null>
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  const [naturalSize, setNaturalSize] = useState<Size | null>(null)
  const [frameSize, setFrameSize] = useState<Size>({ w: 460, h: 460 / aspectRatio })
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  })

  // Track rendered frame dimensions so preview pan offsets map 1:1 to export canvas
  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height })
      }
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    setZoom(1)
    setOffsetX(0)
    setOffsetY(0)
    setImgError(false)
    onTransformChange(false)
    const el = imgRef.current
    if (el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight })
    } else {
      setNaturalSize(null)
    }
  }, [sourceUrl, onTransformChange])

  const markDirty = useCallback(() => {
    onTransformChange(true)
  }, [onTransformChange])

  useEffect(() => {
    const el = frameRef.current
    if (!el || !sourceUrl || imgError) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.08 : -0.08
      setZoom((prev) => {
        const next = Math.max(0.5, Math.min(3, Number((prev + delta).toFixed(2))))
        return next
      })
      onTransformChange(true)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [sourceUrl, imgError, onTransformChange])

  useEffect(() => {
    exportRef.current = () =>
      exportCroppedCanvas({
        sourceUrl,
        domImg: imgRef.current,
        naturalSize,
        frameSize,
        outputWidth,
        outputHeight,
        zoom,
        offsetX,
        offsetY,
      })
    return () => {
      exportRef.current = null
    }
  }, [exportRef, sourceUrl, naturalSize, outputWidth, outputHeight, zoom, offsetX, offsetY, frameSize])

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const problem = validateImageFile(file)
    if (problem) {
      setFileError(problem)
      return
    }
    setFileError(null)
    onFileSelected(file)
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!sourceUrl) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDragging(true)
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offsetX,
      origY: offsetY,
    }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    setOffsetX(dragRef.current.origX + dx)
    setOffsetY(dragRef.current.origY + dy)
    markDirty()
  }

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    setIsDragging(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  useEffect(() => {
    const el = frameRef.current
    if (!el || !sourceUrl) return

    const onWheel = (e: globalThis.WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      e.stopPropagation()
      const delta = Math.max(-0.12, Math.min(0.12, -e.deltaY * 0.01))
      if (delta === 0) return
      setZoom((z) => Math.min(3, Math.max(0.4, Number((z + delta).toFixed(2)))))
      markDirty()
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
    }
  }, [sourceUrl, markDirty])

  const handleFitContain = () => {
    if (!naturalSize) return
    setZoom(Number(getContainZoom(naturalSize.w, naturalSize.h, frameSize.w, frameSize.h).toFixed(2)))
    setOffsetX(0)
    setOffsetY(0)
    markDirty()
  }

  const handleResetCover = () => {
    setZoom(1)
    setOffsetX(0)
    setOffsetY(0)
    markDirty()
  }

  const adjustZoom = (delta: number) => {
    setZoom((z) => Math.min(3, Math.max(0.4, Number((z + delta).toFixed(2)))))
    markDirty()
  }

  const setZoomValue = (value: number) => {
    setZoom(value)
    markDirty()
  }

  const baseDims = naturalSize
    ? getBaseDims(naturalSize.w, naturalSize.h, frameSize.w, frameSize.h)
    : null

  return {
    fileInputRef,
    frameRef,
    imgRef,
    zoom,
    offsetX,
    offsetY,
    isDragging,
    imgError,
    setImgError,
    fileError,
    setNaturalSize,
    baseDims,
    handleFileChange,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleFitContain,
    handleResetCover,
    adjustZoom,
    setZoomValue,
  }
}
