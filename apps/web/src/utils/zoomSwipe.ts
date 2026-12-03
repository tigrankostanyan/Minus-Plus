export const SLIDE_GAP_PX = 16
export const SWIPE_DISTANCE_RATIO = 0.22
export const SWIPE_VELOCITY_THRESHOLD = 0.32
export const SWIPE_MIN_FLICK_PX = 18

/** Applies iOS-style rubber-band damping when pulling past the first or last slide. */
export function applyEdgeResistance(
  dx: number,
  activeIndex: number,
  slideCount: number,
  stageWidth: number,
): number {
  const pullingPastStart = activeIndex <= 0 && dx > 0
  const pullingPastEnd = activeIndex >= slideCount - 1 && dx < 0
  if (!pullingPastStart && !pullingPastEnd) {
    return dx
  }
  const safeWidth = Math.max(stageWidth, 240)
  return (dx / (1 + Math.abs(dx) / (safeWidth * 0.55))) * 0.45
}

export interface ResolveSwipeTargetParams {
  dx: number
  velocityX: number
  activeIndex: number
  slideCount: number
  stageWidth: number
}

/** Resolves the target slide index from drag distance and release velocity. */
export function resolveSwipeTargetIndex({
  dx,
  velocityX,
  activeIndex,
  slideCount,
  stageWidth,
}: ResolveSwipeTargetParams): number {
  if (slideCount <= 1) return 0

  const threshold = Math.max(40, stageWidth * SWIPE_DISTANCE_RATIO)
  const isFlickNext =
    velocityX <= -SWIPE_VELOCITY_THRESHOLD && dx <= -SWIPE_MIN_FLICK_PX
  const isFlickPrev =
    velocityX >= SWIPE_VELOCITY_THRESHOLD && dx >= SWIPE_MIN_FLICK_PX

  if ((dx <= -threshold || isFlickNext) && activeIndex < slideCount - 1) {
    return activeIndex + 1
  }
  if ((dx >= threshold || isFlickPrev) && activeIndex > 0) {
    return activeIndex - 1
  }
  return activeIndex
}

/** Computes a smooth settle transition duration clamped between 360ms and 560ms. */
export function computeSettleDuration(
  remainingPx: number,
  velocityX: number,
): number {
  const speed = Math.max(Math.abs(velocityX), 0.55)
  return Math.min(560, Math.max(360, Math.round(Math.abs(remainingPx) / speed)))
}
