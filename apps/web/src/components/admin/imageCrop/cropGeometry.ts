export interface CropTransform {
  zoom: number
  offsetX: number
  offsetY: number
}

export interface Size {
  w: number
  h: number
}

export function isExternalImageUrl(url: string): boolean {
  return (
    /^https?:\/\//i.test(url) &&
    typeof window !== 'undefined' &&
    !url.startsWith(window.location.origin)
  )
}

export function getBaseDims(natW: number, natH: number, boxW: number, boxH: number): Size {
  const imgAspect = natW / natH
  const boxAspect = boxW / boxH
  if (imgAspect > boxAspect) {
    return { w: boxH * imgAspect, h: boxH }
  }
  return { w: boxW, h: boxW / imgAspect }
}

export function getContainZoom(natW: number, natH: number, boxW: number, boxH: number): number {
  const base = getBaseDims(natW, natH, boxW, boxH)
  const scaleW = boxW / base.w
  const scaleH = boxH / base.h
  return Math.max(0.4, Math.min(1, Math.min(scaleW, scaleH)))
}

export async function exportCroppedCanvas({
  sourceUrl,
  domImg,
  naturalSize,
  frameSize,
  outputWidth,
  outputHeight,
  zoom,
  offsetX,
  offsetY,
}: {
  sourceUrl: string
  domImg: HTMLImageElement | null
  naturalSize: Size | null
  frameSize: Size
  outputWidth: number
  outputHeight: number
  zoom: number
  offsetX: number
  offsetY: number
}): Promise<File | null> {
  if (!sourceUrl) return null
  const canvas = document.createElement('canvas')
  canvas.width = outputWidth
  canvas.height = outputHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  let drawSource: HTMLImageElement | null = null
  if (domImg && domImg.complete && domImg.naturalWidth > 0) {
    drawSource = domImg
  } else {
    const img = new Image()
    if (isExternalImageUrl(sourceUrl)) {
      img.crossOrigin = 'anonymous'
    }
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Չհաջողվեց բեռնել նկարը կտրելու համար'))
      img.src = sourceUrl
    })
    drawSource = img
  }

  const natW = drawSource.naturalWidth || naturalSize?.w || outputWidth
  const natH = drawSource.naturalHeight || naturalSize?.h || outputHeight

  ctx.fillStyle = '#14201A'
  ctx.fillRect(0, 0, outputWidth, outputHeight)

  const base = getBaseDims(natW, natH, outputWidth, outputHeight)
  const drawW = base.w * zoom
  const drawH = base.h * zoom

  // Scale preview pixel offsets to output canvas pixel offsets
  const scaleToOutX = frameSize.w > 0 ? outputWidth / frameSize.w : 1
  const scaleToOutY = frameSize.h > 0 ? outputHeight / frameSize.h : 1
  const dx = (outputWidth - drawW) / 2 + offsetX * scaleToOutX
  const dy = (outputHeight - drawH) / 2 + offsetY * scaleToOutY

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(drawSource, dx, dy, drawW, drawH)

  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', 0.92),
  )
  let ext = 'webp'
  let mime = 'image/webp'
  if (!blob) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92),
    )
    ext = 'jpg'
    mime = 'image/jpeg'
  }
  if (!blob) return null
  return new File([blob], `cropped-${Date.now()}.${ext}`, { type: mime })
}
