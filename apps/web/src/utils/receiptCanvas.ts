import { formatDram } from '~/utils/format'
import { buildReceiptFilename, type ReceiptData } from '~/utils/receiptData'
import {
  CONTENT_W,
  INNER_PAD_X,
  LOGICAL_WIDTH,
  OUTER_PAD_Y,
  PAPER_W,
  PAPER_X,
  SCALE,
  ZIGZAG_H,
  drawBarcode,
  drawDashedDivider,
  drawReceiptPaperPath,
  measureReceiptLayout,
  receiptFont,
  wrapCanvasText,
} from '~/utils/receiptDraw'

export { wrapCanvasText }

export function renderReceiptCanvas(data: ReceiptData): HTMLCanvasElement {
  const scratch = document.createElement('canvas')
  const sCtx = scratch.getContext('2d')
  if (!sCtx) throw new Error('Canvas 2D context unavailable')
  const { storeNameLines, showSubtitle, storeAddressLines, metaRows, itemLayouts, paperH } =
    measureReceiptLayout(sCtx, data)

  const totalH = paperH + OUTER_PAD_Y * 2
  const canvas = document.createElement('canvas')
  canvas.width = LOGICAL_WIDTH * SCALE
  canvas.height = totalH * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.scale(SCALE, SCALE)

  ctx.fillStyle = '#EEF2F0'
  ctx.fillRect(0, 0, LOGICAL_WIDTH, totalH)

  ctx.save()
  ctx.shadowColor = 'rgba(30, 47, 59, 0.12)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  drawReceiptPaperPath(ctx, PAPER_X, OUTER_PAD_Y, PAPER_W, paperH)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.restore()

  const cx = LOGICAL_WIDTH / 2
  const leftX = PAPER_X + INNER_PAD_X
  const rightX = PAPER_X + PAPER_W - INNER_PAD_X
  let y = OUTER_PAD_Y + ZIGZAG_H + 26

  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#0E9F5A'
  ctx.font = receiptFont(19, '700')
  for (const line of storeNameLines) {
    ctx.fillText(line, cx, y)
    y += 24
  }

  if (showSubtitle) {
    ctx.fillStyle = '#47525A'
    ctx.font = receiptFont(11.5, '600')
    ctx.fillText('Օնլայն սուպերմարկետ', cx, y)
    y += 20
  } else {
    y += 6
  }

  ctx.fillStyle = '#64748B'
  ctx.font = receiptFont(11, '400')
  for (const line of storeAddressLines) {
    ctx.fillText(line, cx, y)
    y += 16
  }
  if (data.storePhone) {
    ctx.fillText(data.storePhone, cx, y)
    y += 16
  }

  y += 12
  drawDashedDivider(ctx, y)
  y += 18

  ctx.fillStyle = '#1E2F3B'
  ctx.font = receiptFont(14, '700')
  ctx.fillText('ՊԱՏՎԵՐԻ ՉԵԿ', cx, y)
  y += 24
  const badgeText = `#${data.orderNumber.replace(/^#/, '')}`
  ctx.font = receiptFont(13, '700')
  const bw = ctx.measureText(badgeText).width + 22
  ctx.fillStyle = '#DEF9EC'
  ctx.fillRect(cx - bw / 2, y, bw, 22)
  ctx.fillStyle = '#0E9F5A'
  ctx.fillText(badgeText, cx, y + 4)
  y += 26

  for (const row of metaRows) {
    ctx.textAlign = 'left'
    ctx.fillStyle = '#64748B'
    ctx.font = receiptFont(12, '400')
    ctx.fillText(row.label, leftX, y)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#1E2F3B'
    ctx.font = receiptFont(12, '600')
    for (const line of row.lines) {
      ctx.fillText(line, rightX, y)
      y += 17
    }
    y += 4
  }

  y += 10
  drawDashedDivider(ctx, y)
  y += 16

  ctx.fillStyle = '#64748B'
  ctx.font = receiptFont(10.5, '700')
  ctx.textAlign = 'left'
  ctx.fillText('ԱՊՐԱՆՔ', leftX, y)
  ctx.textAlign = 'right'
  ctx.fillText('ԳՈՒՄԱՐ', rightX, y)
  y += 22

  itemLayouts.forEach(({ item, nameLines, subLines }, idx) => {
    ctx.textAlign = 'left'
    ctx.fillStyle = '#1E2F3B'
    ctx.font = receiptFont(12.5, '600')
    ctx.fillText(nameLines[0] ?? '', leftX, y)
    ctx.textAlign = 'right'
    ctx.font = receiptFont(12.5, '700')
    ctx.fillText(formatDram(item.lineTotal), rightX, y)
    y += 17

    ctx.textAlign = 'left'
    ctx.font = receiptFont(12.5, '600')
    for (let i = 1; i < nameLines.length; i++) {
      ctx.fillText(nameLines[i], leftX, y)
      y += 17
    }
    ctx.fillStyle = '#64748B'
    ctx.font = receiptFont(11, '400')
    for (const sub of subLines) {
      ctx.fillText(sub, leftX, y)
      y += 15
    }
    y += 8
    if (idx < itemLayouts.length - 1) drawDashedDivider(ctx, y, '#E5EBE8')
    y += 6
  })

  y += 8
  drawDashedDivider(ctx, y)
  y += 18

  ctx.textAlign = 'left'
  ctx.fillStyle = '#47525A'
  ctx.font = receiptFont(12.5, '400')
  ctx.fillText(`Ապրանքներ (${data.totalItemsCount} հատ)՝`, leftX, y)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#1E2F3B'
  ctx.font = receiptFont(12.5, '600')
  ctx.fillText(formatDram(data.subtotal), rightX, y)
  y += 22

  const distPart =
    data.deliveryDistanceKm !== undefined && data.deliveryDistanceKm !== null
      ? ` (${data.deliveryDistanceKm} կմ${data.deliveryDistanceSource === 'estimate' ? ', մոտավոր' : ''})`
      : ''
  ctx.textAlign = 'left'
  ctx.fillStyle = '#47525A'
  ctx.font = receiptFont(12.5, '400')
  ctx.fillText(`Առաքում${distPart}՝`, leftX, y)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#1E2F3B'
  ctx.font = receiptFont(12.5, '600')
  ctx.fillText(data.deliveryFee > 0 ? formatDram(data.deliveryFee) : 'Անվճար', rightX, y)
  y += 22

  ctx.fillStyle = '#D9E2DD'
  ctx.fillRect(leftX, y, CONTENT_W, 1.5)
  y += 12

  ctx.textAlign = 'left'
  ctx.fillStyle = '#1E2F3B'
  ctx.font = receiptFont(16, '700')
  ctx.fillText('ԸՆԴԱՄԵՆԸ', leftX, y + 2)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#0E9F5A'
  ctx.font = receiptFont(19, '700')
  ctx.fillText(formatDram(data.total), rightX, y)
  y += 30

  drawDashedDivider(ctx, y)
  y += 20
  drawBarcode(ctx, data.orderNumber, cx, y)
  y += 44

  ctx.textAlign = 'center'
  ctx.fillStyle = '#1E2F3B'
  ctx.font = receiptFont(12, '600')
  ctx.fillText('Շնորհակալություն գնումների համար։', cx, y)
  y += 20
  ctx.fillStyle = '#64748B'
  ctx.font = receiptFont(11, '400')
  ctx.fillText('plusminus.am', cx, y)

  return canvas
}

export async function downloadReceiptPng(data: ReceiptData): Promise<string> {
  const filename = buildReceiptFilename(data.orderNumber)
  const canvas = renderReceiptCanvas(data)
  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => resolve(b), 'image/png')
    } else {
      resolve(null)
    }
  })

  const anchor = document.createElement('a')
  anchor.download = filename
  if (blob) {
    const objectUrl = URL.createObjectURL(blob)
    anchor.href = objectUrl
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000)
  } else {
    anchor.href = canvas.toDataURL('image/png')
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }
  return filename
}
