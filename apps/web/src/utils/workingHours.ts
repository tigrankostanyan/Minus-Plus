export interface PreorderTimeSlot {
  value: string
  label: string
}

export interface StoreWorkingStatus {
  isOpenNow: boolean
  hoursLabel: string
  openTime: string
  closeTime: string
  nextDeliveryDayLabel: 'Այսօր' | 'Վաղը'
  preorderSlots: PreorderTimeSlot[]
}

const DEFAULT_HOURS = '09:00 - 23:00'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function parseHoursRange(raw?: string | null): {
  openMinutes: number
  closeMinutes: number
  openTime: string
  closeTime: string
  hoursLabel: string
} | null {
  const text = (raw || '').trim()
  if (!text) return null
  const match = text.match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*[-–—]\s*(\d{1,2})\s*[:.]\s*(\d{2})/)
  if (!match) return null

  const openH = Number(match[1])
  const openM = Number(match[2])
  const closeH = Number(match[3])
  const closeM = Number(match[4])

  if (
    !Number.isFinite(openH) ||
    !Number.isFinite(openM) ||
    !Number.isFinite(closeH) ||
    !Number.isFinite(closeM) ||
    openH < 0 ||
    openH > 23 ||
    openM < 0 ||
    openM > 59 ||
    closeH < 0 ||
    closeH > 24 ||
    closeM < 0 ||
    closeM > 59
  ) {
    return null
  }

  const openMinutes = openH * 60 + openM
  const closeMinutes = closeH * 60 + closeM
  if (closeMinutes <= openMinutes) return null

  const openTime = `${pad2(openH)}:${pad2(openM)}`
  const closeTime = `${pad2(closeH)}:${pad2(closeM)}`
  return {
    openMinutes,
    closeMinutes,
    openTime,
    closeTime,
    hoursLabel: `${openTime} - ${closeTime}`,
  }
}

function getYerevanMinutesOfDay(now: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Yerevan',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now)
    const hourPart = Number(parts.find((p) => p.type === 'hour')?.value ?? '0')
    const minutePart = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
    const h = hourPart === 24 ? 0 : hourPart
    if (Number.isFinite(h) && Number.isFinite(minutePart)) {
      return h * 60 + minutePart
    }
  } catch {
    // Fallback to local device time if Intl timezone is unavailable
  }
  return now.getHours() * 60 + now.getMinutes()
}

function buildPreorderSlots(
  openMinutes: number,
  closeMinutes: number,
  dayLabel: 'Այսօր' | 'Վաղը',
): PreorderTimeSlot[] {
  const slots: PreorderTimeSlot[] = []
  let start = openMinutes
  while (start + 60 <= closeMinutes) {
    const end = start + 60
    const label = `${pad2(Math.floor(start / 60))}:${pad2(start % 60)} - ${pad2(Math.floor(end / 60))}:${pad2(end % 60)}`
    slots.push({
      label,
      value: `Նախնական պատվեր · ${dayLabel}, ${label}`,
    })
    start = end
  }
  if (start < closeMinutes) {
    const label = `${pad2(Math.floor(start / 60))}:${pad2(start % 60)} - ${pad2(Math.floor(closeMinutes / 60))}:${pad2(closeMinutes % 60)}`
    slots.push({
      label,
      value: `Նախնական պատվեր · ${dayLabel}, ${label}`,
    })
  }
  return slots
}

export function getStoreWorkingStatus(
  workingHoursDaily?: string | null,
  now: Date = new Date(),
): StoreWorkingStatus {
  const parsed = parseHoursRange(workingHoursDaily || DEFAULT_HOURS)
  if (!parsed) {
    return {
      isOpenNow: true,
      hoursLabel: workingHoursDaily || DEFAULT_HOURS,
      openTime: '09:00',
      closeTime: '23:00',
      nextDeliveryDayLabel: 'Վաղը',
      preorderSlots: [],
    }
  }

  const currentMinutes = getYerevanMinutesOfDay(now)
  const isOpenNow =
    currentMinutes >= parsed.openMinutes && currentMinutes < parsed.closeMinutes
  const nextDeliveryDayLabel: 'Այսօր' | 'Վաղը' =
    currentMinutes < parsed.openMinutes ? 'Այսօր' : 'Վաղը'

  return {
    isOpenNow,
    hoursLabel: parsed.hoursLabel,
    openTime: parsed.openTime,
    closeTime: parsed.closeTime,
    nextDeliveryDayLabel,
    preorderSlots: buildPreorderSlots(
      parsed.openMinutes,
      parsed.closeMinutes,
      nextDeliveryDayLabel,
    ),
  }
}
