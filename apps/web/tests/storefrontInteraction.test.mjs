import test from 'node:test'
import assert from 'node:assert/strict'

import {
  SMOOTH_SCROLL_LERP,
  getSmoothScrollLerp,
  pauseSmoothScroll,
  resumeSmoothScroll,
  scrollPageToTop,
  setActiveLenis,
  shouldEnableSmoothScroll,
} from '../src/lib/smoothScroll.ts'
import {
  applyEdgeResistance,
  computeSettleDuration,
  resolveSwipeTargetIndex,
} from '../src/utils/zoomSwipe.ts'

test('getSmoothScrollLerp returns crisper lerp for /shop catalog routes', () => {
  assert.equal(getSmoothScrollLerp('/shop'), SMOOTH_SCROLL_LERP.catalog)
  assert.equal(getSmoothScrollLerp('/shop/dairy'), SMOOTH_SCROLL_LERP.catalog)
  assert.equal(getSmoothScrollLerp('/'), SMOOTH_SCROLL_LERP.default)
  assert.equal(getSmoothScrollLerp('/product/123'), SMOOTH_SCROLL_LERP.default)
})

test('shouldEnableSmoothScroll returns false safely in non-browser SSR environment', () => {
  assert.equal(shouldEnableSmoothScroll(), false)
})

test('pauseSmoothScroll and resumeSmoothScroll ref-count Lenis stop/start safely', () => {
  let stopCalls = 0
  let startCalls = 0
  const mockLenis = {
    stop() {
      stopCalls += 1
    },
    start() {
      startCalls += 1
    },
  }

  try {
    setActiveLenis(mockLenis)
    pauseSmoothScroll()
    pauseSmoothScroll()
    assert.equal(stopCalls, 1)
    assert.equal(startCalls, 0)

    resumeSmoothScroll()
    assert.equal(startCalls, 0)

    resumeSmoothScroll()
    assert.equal(startCalls, 1)

    setActiveLenis(null)
    pauseSmoothScroll()
    setActiveLenis(mockLenis)
    assert.equal(stopCalls, 2)
    resumeSmoothScroll()
    assert.equal(startCalls, 2)
  } finally {
    setActiveLenis(null)
  }
})

test('scrollPageToTop delegates to active Lenis when not paused', () => {
  const scrollCalls = []
  const prevWindow = globalThis.window
  globalThis.window = { scrollTo: () => {} }

  try {
    setActiveLenis({
      scrollTo(target, options) {
        scrollCalls.push({ target, options })
      },
    })

    scrollPageToTop()
    assert.equal(scrollCalls.length, 1)
    assert.equal(scrollCalls[0].target, 0)
    assert.equal(typeof scrollCalls[0].options?.duration, 'number')
    assert.equal(typeof scrollCalls[0].options?.easing, 'function')

    scrollPageToTop({ immediate: true })
    assert.equal(scrollCalls.length, 2)
    assert.deepEqual(scrollCalls[1], { target: 0, options: { immediate: true } })
  } finally {
    setActiveLenis(null)
    if (prevWindow === undefined) {
      delete globalThis.window
    } else {
      globalThis.window = prevWindow
    }
  }
})

test('applyEdgeResistance tracks 1:1 inside bounds and damps pulls past edges', () => {
  assert.equal(applyEdgeResistance(-80, 0, 3, 400), -80)
  assert.equal(applyEdgeResistance(80, 1, 3, 400), 80)

  const leftEdge = applyEdgeResistance(100, 0, 3, 400)
  assert.ok(leftEdge > 0 && leftEdge < 45)

  const rightEdge = applyEdgeResistance(-100, 2, 3, 400)
  assert.ok(rightEdge < 0 && rightEdge > -45)
})

test('resolveSwipeTargetIndex honors distance threshold, fast flick velocity, and bounds', () => {
  assert.equal(
    resolveSwipeTargetIndex({ dx: -100, velocityX: 0, activeIndex: 0, slideCount: 3, stageWidth: 400 }),
    1,
  )
  assert.equal(
    resolveSwipeTargetIndex({ dx: -30, velocityX: -0.1, activeIndex: 0, slideCount: 3, stageWidth: 400 }),
    0,
  )
  assert.equal(
    resolveSwipeTargetIndex({ dx: -25, velocityX: -0.5, activeIndex: 0, slideCount: 3, stageWidth: 400 }),
    1,
  )
  assert.equal(
    resolveSwipeTargetIndex({ dx: 25, velocityX: 0.5, activeIndex: 2, slideCount: 3, stageWidth: 400 }),
    1,
  )
  assert.equal(
    resolveSwipeTargetIndex({ dx: 150, velocityX: 1, activeIndex: 0, slideCount: 3, stageWidth: 400 }),
    0,
  )
  assert.equal(
    resolveSwipeTargetIndex({ dx: -150, velocityX: -1, activeIndex: 2, slideCount: 3, stageWidth: 400 }),
    2,
  )
})

test('computeSettleDuration clamps settle timings between 360ms and 560ms', () => {
  assert.equal(computeSettleDuration(50, 2), 360)
  assert.equal(computeSettleDuration(500, 0.5), 560)
  const mid = computeSettleDuration(450, 1.0)
  assert.equal(mid, 450)
})
