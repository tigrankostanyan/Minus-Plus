import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

function resolveChromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  if (process.platform === 'darwin') {
    return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  }
  if (process.platform === 'win32') {
    return 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  }
  return 'google-chrome'
}

const BASE_URL = (process.env.E2E_BASE_URL || 'http://127.0.0.1:5051').replace(/\/+$/, '')
const CHROME_PATH = resolveChromePath()
const CDP_PORT = Number(process.env.E2E_CDP_PORT || 9229)

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.id = 0
    this.pending = new Map()
    this.events = []
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true })
      this.ws.addEventListener('error', reject, { once: true })
    })
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data))
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message))
        else resolve(msg.result)
      } else if (msg.method) {
        this.events.push(msg)
      }
    })
  }

  async send(method, params = {}) {
    await this.ready
    const id = ++this.id
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Eval exception')
    }
    return res.result?.value
  }

  close() {
    this.ws.close()
  }
}

async function waitForCdp(port, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`)
      if (res.ok) {
        const list = await res.json()
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
        if (page) return page.webSocketDebuggerUrl
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('Timed out waiting for headless Chrome CDP')
}

async function navigateAndCheck(cdp, routePath, width) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height: 844,
    deviceScaleFactor: 1,
    mobile: width < 768,
  })
  await cdp.send('Page.navigate', { url: `${BASE_URL}${routePath}` })
  await new Promise((r) => setTimeout(r, 900))
  const stats = await cdp.eval(`(() => ({
    title: document.title,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyLen: document.body.innerText.trim().length,
  }))()`)
  assert.ok(stats.bodyLen > 20, `${routePath} at ${width}px rendered empty body`)
  assert.ok(
    stats.scrollWidth <= stats.innerWidth,
    `${routePath} at ${width}px overflow: scrollWidth=${stats.scrollWidth} > innerWidth=${stats.innerWidth}`,
  )
  return stats
}

async function run() {
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-e2e-'))
  const chrome = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--no-sandbox',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profileDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  )

  let cdp
  try {
    const wsUrl = await waitForCdp(CDP_PORT)
    cdp = new CdpClient(wsUrl)
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')

    const runtimeErrors = []
    cdp.ws.addEventListener('message', (ev) => {
      const m = JSON.parse(String(ev.data))
      if (m.method === 'Runtime.exceptionThrown') {
        runtimeErrors.push(m.params?.exceptionDetails?.text || 'uncaught exception')
      }
    })

    // 1. Multi-viewport overflow & render check across all key routes
    const widths = [360, 390, 768, 1024, 1440]
    for (const w of widths) {
      await navigateAndCheck(cdp, '/', w)
      await navigateAndCheck(cdp, '/shop', w)
    }
    await navigateAndCheck(cdp, '/product/gyumri-lavash', 390)
    await navigateAndCheck(cdp, '/cart', 390)
    await navigateAndCheck(cdp, '/admin/login', 390)

    // 2. End-to-end storefront cart -> checkout validation & focus flow (mobile 390px)
    await navigateAndCheck(cdp, '/product/gyumri-lavash', 390)
    const added = await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => /Ավելացնել զամբյուղ/i.test(b.textContent || ''));
      if (!btn) return false;
      btn.click();
      return true;
    })()`)
    assert.equal(added, true, 'Add to cart button not found on product page')
    await new Promise((r) => setTimeout(r, 300))

    await navigateAndCheck(cdp, '/cart', 390)
    const openedCheckout = await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => /Ձևակերպել պատվերը/i.test(b.textContent || ''));
      if (!btn) return false;
      btn.click();
      return true;
    })()`)
    assert.equal(openedCheckout, true, 'Checkout trigger button not found on /cart')
    await new Promise((r) => setTimeout(r, 300))

    const submitted = await cdp.eval(`(() => {
      const nameInput = document.getElementById('checkout-name');
      const form = nameInput?.closest('form');
      if (!form) return false;
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      return true;
    })()`)
    assert.equal(submitted, true, 'Checkout form missing')
    await new Promise((r) => setTimeout(r, 150))

    const checkoutFocusOk = await cdp.eval(`(() => {
      const nameInput = document.getElementById('checkout-name');
      return {
        activeId: document.activeElement?.id || null,
        invalidAttr: nameInput?.getAttribute('aria-invalid') || null,
        alertText: document.querySelector('[role="alert"]')?.textContent || null,
      };
    })()`)
    assert.equal(checkoutFocusOk.activeId, 'checkout-name', 'First invalid input should receive focus')
    assert.equal(checkoutFocusOk.invalidAttr, 'true', 'Invalid input should have aria-invalid=true')
    assert.ok(checkoutFocusOk.alertText, 'Alert message should appear on invalid submit')

    assert.equal(runtimeErrors.length, 0, `Uncaught page errors: ${runtimeErrors.join('; ')}`)
    console.log(
      JSON.stringify({
        e2e: 'PASS',
        viewportsChecked: widths,
        routesChecked: ['/', '/shop', '/product/gyumri-lavash', '/cart', '/admin/login'],
        checkoutValidationAndFocus: 'PASS',
        runtimeErrors: 0,
      }),
    )
  } finally {
    try { cdp?.close() } catch {}
    try { chrome.kill('SIGKILL') } catch {}
    await new Promise((r) => setTimeout(r, 400))
    try {
      fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
    } catch {
      // Chrome child processes on Windows may keep a handle briefly; do not fail a passing run
    }
  }
}

run().catch((err) => {
  console.error('E2E FAILED:', err)
  process.exit(1)
})

