export const DESKTOP_ZOOM_STEPS = [1, 1.75, 2.5]
export const MIN_SCALE = 1
export const MAX_SCALE = 4
export const DEFAULT_SETTLE_MS = 560
export const CLICK_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'
export const SWIPE_EASING = 'cubic-bezier(0.25, 0.85, 0.3, 1)'

export function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val))
}

export function getTouchDistance(
  t1: { clientX: number; clientY: number },
  t2: { clientX: number; clientY: number },
) {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
}
