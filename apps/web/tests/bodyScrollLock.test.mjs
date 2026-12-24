import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const testsDir = path.dirname(fileURLToPath(import.meta.url))
const srcRoot = path.resolve(testsDir, '../src')

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('~/')) {
      const target = path.join(srcRoot, specifier.slice(2))
      const withExt = target.endsWith('.ts') ? target : `${target}.ts`
      return { url: pathToFileURL(withExt).href, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})

const { acquireBodyScrollLock, releaseBodyScrollLock } = await import(
  '../src/hooks/useBodyScrollLock.ts'
)
const { setActiveLenis } = await import('../src/lib/smoothScroll.ts')

function createMockDom({
  scrollY = 320,
  innerWidth = 1280,
  clientWidth = 1265,
  pathname = '/cart',
  search = '',
  computedPaddingRight = '4px',
} = {}) {
  const classes = new Set()
  const cssVars = new Map()
  const windowListeners = new Map()
  const documentListeners = new Map()
  const scrollToCalls = []

  const docElStyle = {
    overflow: 'auto',
    overscrollBehavior: 'auto',
    setProperty(name, value) {
      cssVars.set(name, value)
    },
    removeProperty(name) {
      cssVars.delete(name)
    },
  }

  const bodyStyle = {
    position: '',
    top: '',
    left: '',
    right: '',
    width: '',
    overflow: '',
    overscrollBehavior: '',
    paddingRight: '',
  }

  const mockDocument = {
    documentElement: {
      clientWidth,
      scrollTop: scrollY,
      style: docElStyle,
      classList: {
        add(cls) {
          classes.add(cls)
        },
        remove(cls) {
          classes.delete(cls)
        },
        contains(cls) {
          return classes.has(cls)
        },
      },
    },
    body: {
      style: bodyStyle,
    },
    addEventListener(type, listener) {
      if (!documentListeners.has(type)) documentListeners.set(type, new Set())
      documentListeners.get(type).add(listener)
    },
    removeEventListener(type, listener) {
      documentListeners.get(type)?.delete(listener)
    },
  }

  const mockWindow = {
    innerWidth,
    scrollY,
    location: { pathname, search },
    getComputedStyle() {
      return { paddingRight: computedPaddingRight }
    },
    scrollTo(arg1, arg2) {
      scrollToCalls.push(typeof arg1 === 'object' ? arg1 : { top: arg1, left: arg2 })
      const nextY = typeof arg1 === 'object' ? arg1.top : arg2
      if (typeof nextY === 'number') {
        mockWindow.scrollY = nextY
        mockDocument.documentElement.scrollTop = nextY
      }
    },
    addEventListener(type, listener) {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set())
      windowListeners.get(type).add(listener)
    },
    removeEventListener(type, listener) {
      windowListeners.get(type)?.delete(listener)
    },
  }

  return {
    mockWindow,
    mockDocument,
    classes,
    cssVars,
    scrollToCalls,
    emitWindowEvent(type) {
      for (const listener of windowListeners.get(type) ?? []) {
        listener({ type })
      }
    },
  }
}

function withMockDom(options, fn) {
  const prevWindow = globalThis.window
  const prevDocument = globalThis.document
  const env = createMockDom(options)
  globalThis.window = env.mockWindow
  globalThis.document = env.mockDocument
  try {
    fn(env)
  } finally {
    setActiveLenis(null)
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
    if (prevDocument === undefined) delete globalThis.document
    else globalThis.document = prevDocument
  }
}

test('acquireBodyScrollLock locks html without breaking body sticky positioning and compensates scrollbar', () => {
  withMockDom({ scrollY: 420, innerWidth: 1280, clientWidth: 1264, computedPaddingRight: '8px' }, (env) => {
    const docEl = env.mockDocument.documentElement
    const body = env.mockDocument.body

    acquireBodyScrollLock()

    assert.equal(docEl.classList.contains('pm-scroll-locked'), true)
    assert.equal(docEl.style.overflow, 'hidden')
    assert.equal(docEl.style.overscrollBehavior, 'none')
    assert.equal(env.cssVars.get('--pm-scrollbar-comp'), '16px')
    assert.equal(body.style.paddingRight, '24px')

    // Keep body out of position: fixed and overflow: hidden so sticky headers stay pinned
    assert.equal(body.style.position, '')
    assert.equal(body.style.top, '')
    assert.equal(body.style.overflow, '')
    assert.equal(body.style.overscrollBehavior, '')
    assert.equal(env.mockWindow.scrollY, 420)

    releaseBodyScrollLock()

    assert.equal(docEl.classList.contains('pm-scroll-locked'), false)
    assert.equal(env.cssVars.has('--pm-scrollbar-comp'), false)
    assert.equal(docEl.style.overflow, 'auto')
    assert.equal(docEl.style.overscrollBehavior, 'auto')
    assert.equal(body.style.paddingRight, '')
    assert.equal(env.scrollToCalls.length, 0)
  })
})

test('stacked scroll locks reference-count properly and only restore on final release', () => {
  withMockDom({ scrollY: 250, innerWidth: 1000, clientWidth: 990, computedPaddingRight: '0px' }, (env) => {
    const docEl = env.mockDocument.documentElement
    const body = env.mockDocument.body

    acquireBodyScrollLock()
    acquireBodyScrollLock()

    releaseBodyScrollLock()
    assert.equal(docEl.classList.contains('pm-scroll-locked'), true)
    assert.equal(docEl.style.overflow, 'hidden')
    assert.equal(body.style.paddingRight, '10px')
    assert.equal(env.cssVars.get('--pm-scrollbar-comp'), '10px')

    releaseBodyScrollLock()
    assert.equal(docEl.classList.contains('pm-scroll-locked'), false)
    assert.equal(docEl.style.overflow, 'auto')
    assert.equal(body.style.paddingRight, '')
    assert.equal(env.cssVars.has('--pm-scrollbar-comp'), false)
  })
})

test('releaseBodyScrollLock resumes Lenis before removing pm-scroll-locked and handles drift vs route change', () => {
  withMockDom({ scrollY: 300, pathname: '/shop', search: '?page=1' }, (env) => {
    const docEl = env.mockDocument.documentElement
    const events = []
    setActiveLenis({
      stop() {
        events.push(`stop:${docEl.classList.contains('pm-scroll-locked')}`)
      },
      start() {
        events.push(`start:${docEl.classList.contains('pm-scroll-locked')}`)
      },
      resize() {
        events.push('resize')
      },
      scrollTo() {},
    })

    // Drift on same location restores saved scrollY both during lock and on unlock
    acquireBodyScrollLock()
    assert.deepEqual(events, ['stop:true'])

    env.mockWindow.scrollY = 120
    env.mockDocument.documentElement.scrollTop = 120
    env.emitWindowEvent('scroll')
    assert.equal(env.scrollToCalls.length, 1)
    assert.equal(env.scrollToCalls[0].top, 300)

    env.mockWindow.scrollY = 500
    env.mockDocument.documentElement.scrollTop = 500
    releaseBodyScrollLock()
    assert.equal(events[1], 'start:true')
    assert.equal(docEl.classList.contains('pm-scroll-locked'), false)
    assert.equal(env.scrollToCalls.length, 2)
    assert.equal(env.scrollToCalls[1].top, 300)
  })

  // Query string change skips scroll restoration on guard and release
  withMockDom({ scrollY: 300, pathname: '/shop', search: '?page=1' }, (env) => {
    acquireBodyScrollLock()
    env.mockWindow.location.search = '?page=2'
    env.mockWindow.scrollY = 0
    env.mockDocument.documentElement.scrollTop = 0
    env.emitWindowEvent('scroll')
    releaseBodyScrollLock()
    assert.equal(env.scrollToCalls.length, 0)
  })

  // Pathname change skips scroll restoration on release
  withMockDom({ scrollY: 300, pathname: '/cart', search: '' }, (env) => {
    acquireBodyScrollLock()
    env.mockWindow.location.pathname = '/shop'
    env.mockWindow.scrollY = 0
    env.mockDocument.documentElement.scrollTop = 0
    releaseBodyScrollLock()
    assert.equal(env.scrollToCalls.length, 0)
  })
})

test('base.css locks html.pm-scroll-locked without locking body', () => {
  const baseCss = fs.readFileSync(path.join(srcRoot, 'styles/base.css'), 'utf8')
  assert.match(baseCss, /html\.pm-scroll-locked\s*\{/)
  assert.doesNotMatch(baseCss, /html\.pm-scroll-locked\s+body/)
})
