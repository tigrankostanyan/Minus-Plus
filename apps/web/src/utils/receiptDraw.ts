import type { ReceiptData } from '~/utils/receiptData'

export const SCALE = 2
export const LOGICAL_WIDTH = 440
export const OUTER_PAD_X = 20
export const OUTER_PAD_Y = 20
export const PAPER_X = OUTER_PAD_X
export const PAPER_W = LOGICAL_WIDTH - OUTER_PAD_X * 2
export const INNER_PAD_X = 24
export const CONTENT_W = PAPER_W - INNER_PAD_X * 2
export const PRICE_COL_W = 92
export const ITEM_NAME_W = CONTENT_W - PRICE_COL_W - 10
export const ZIGZAG_H = 8
const ZIGZAG_STEP = 12
const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Armenian", Arial, sans-serif'

export function receiptFont(size: number, weight: '400' | '600' | '700' = '400'): string {
  return `${weight} ${size}px ${FONT_FAMILY}`
}

export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const cleaned = text.trim()
  if (!cleaned) return ['']
  const words = cleaned.split(/\s+/)
  const lines: string[] = []
  let current = ''

  const pushLongWord = (word: string) => {
    let chunk = ''
    for (const ch of word) {
      const next = chunk + ch
      if (chunk && ctx.measureText(next).width > maxWidth) {
        lines.push(chunk)
        chunk = ch
      } else {
        chunk = next
      }
    }
    return chunk
  }

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else if (!current) {
      current = pushLongWord(word)
    } else {
      lines.push(current)
      current = ctx.measureText(word).width <= maxWidth ? word : pushLongWord(word)
    }
  }
  if (current) lines.push(current)
  return lines
}

export function drawReceiptPaperPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.beginPath()
  ctx.moveTo(x, y + ZIGZAG_H)
  const steps = Math.floor(w / ZIGZAG_STEP)
  const stepW = w / steps
  for (let i = 0; i < steps; i++) {
    ctx.lineTo(x + i * stepW + stepW / 2, y)
    ctx.lineTo(x + (i + 1) * stepW, y + ZIGZAG_H)
  }
  ctx.lineTo(x + w, y + h - ZIGZAG_H)
  for (let i = steps - 1; i >= 0; i--) {
    ctx.lineTo(x + i * stepW + stepW / 2, y + h)
    ctx.lineTo(x + i * stepW, y + h - ZIGZAG_H)
  }
  ctx.closePath()
}

export function drawDashedDivider(ctx: CanvasRenderingContext2D, y: number, color = '#CBD5D0') {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(PAPER_X + INNER_PAD_X, y)
  ctx.lineTo(PAPER_X + PAPER_W - INNER_PAD_X, y)
  ctx.stroke()
  ctx.restore()
}

export function drawBarcode(
  ctx: CanvasRenderingContext2D,
  seedText: string,
  centerX: number,
  y: number,
) {
  let seed = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i)
    seed = Math.imul(seed, 16777619)
  }
  const bars: number[] = []
  let totalW = 0
  for (let i = 0; i < 46; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const width = (seed % 3) + 1
    bars.push(width)
    totalW += width + (i < 45 ? 1.5 : 0)
  }
  let x = centerX - totalW / 2
  ctx.fillStyle = '#1E2F3B'
  for (let i = 0; i < bars.length; i++) {
    if (i % 2 === 0 || i === 1 || i === bars.length - 1) {
      ctx.fillRect(x, y, bars[i], 34)
    }
    x += bars[i] + 1.5
  }
}

export function measureReceiptLayout(ctx: CanvasRenderingContext2D, data: ReceiptData) {
  const metaRows: Array<{ label: string; lines: string[] }> = []
  const pushMeta = (label: string, value?: string | null) => {
    const trimmed = value?.trim()
    if (!trimmed) return
    ctx.font = receiptFont(12, '600')
    const labelW = ctx.measureText(label).width
    const maxValW = Math.max(120, CONTENT_W - labelW - 16)
    metaRows.push({ label, lines: wrapCanvasText(ctx, trimmed, maxValW) })
  }

  pushMeta('Ամսաթիվ՝', data.dateText)
  pushMeta('Հաճախորդ՝', data.customerName)
  pushMeta('Հեռախոս՝', data.phone)
  pushMeta('Առաքման հասցե՝', data.address)
  pushMeta('Վճարում՝', data.paymentLabel)
  if (data.notes) pushMeta('Նշում՝', data.notes)

  ctx.font = receiptFont(12.5, '600')
  const itemLayouts = data.items.map((it, idx) => {
    const nameLines = wrapCanvasText(ctx, `${idx + 1}. ${it.name}`, ITEM_NAME_W)
    ctx.font = receiptFont(11, '400')
    const subLines = wrapCanvasText(ctx, it.subtitle, ITEM_NAME_W)
    ctx.font = receiptFont(12.5, '600')
    return { item: it, nameLines, subLines }
  })

  ctx.font = receiptFont(19, '700')
  const storeNameLines = wrapCanvasText(ctx, data.storeName, CONTENT_W)
  const showSubtitle = !/սուպերմարկետ|supermarket/i.test(data.storeName)
  ctx.font = receiptFont(11, '400')
  const storeAddressLines = data.storeAddress
    ? wrapCanvasText(ctx, data.storeAddress, CONTENT_W)
    : []

  let paperH = ZIGZAG_H + 26 + storeNameLines.length * 24 + (showSubtitle ? 20 : 6)
  paperH += storeAddressLines.length * 16
  if (data.storePhone) paperH += 16
  paperH += 12 + 18 + 50
  for (const row of metaRows) paperH += row.lines.length * 17 + 4
  paperH += 10 + 16 + 22
  for (const entry of itemLayouts) {
    paperH += entry.nameLines.length * 17 + entry.subLines.length * 15 + 14
  }
  paperH += 8 + 18 + 22 + 22 + 12 + 30 + 20 + 44 + 20 + 18 + 20 + ZIGZAG_H

  return { storeNameLines, showSubtitle, storeAddressLines, metaRows, itemLayouts, paperH }
}
