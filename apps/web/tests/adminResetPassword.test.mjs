import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { scrubResetTokenFromUrl } from '../src/components/admin/resetPassword/resetUrl.ts'

test('scrubResetTokenFromUrl strips token query param while preserving path, other params, and hash', () => {
  let replacedUrl = null
  const loc = {
    pathname: '/admin/reset-password',
    search: '?token=abcdef123456&lang=hy',
    hash: '#step-1',
  }
  const hist = {
    state: { key: 'r1' },
    replaceState(_state, _title, url) {
      replacedUrl = url
    },
  }

  const scrubbed = scrubResetTokenFromUrl(loc, hist)
  assert.equal(scrubbed, true)
  assert.equal(replacedUrl, '/admin/reset-password?lang=hy#step-1')

  // No-op when token is absent
  let called = false
  const untouched = scrubResetTokenFromUrl(
    { pathname: '/admin/reset-password', search: '', hash: '' },
    { state: null, replaceState() { called = true } },
  )
  assert.equal(untouched, false)
  assert.equal(called, false)
})

test('admin reset-password route meta and Nitro routeRules enforce Referrer-Policy: no-referrer', () => {
  const routeSrc = fs.readFileSync(
    path.resolve('src/routes/admin.reset-password.tsx'),
    'utf8',
  )
  assert.match(routeSrc, /name:\s*'referrer',\s*content:\s*'no-referrer'/)

  const viteSrc = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8')
  assert.match(viteSrc, /'\/admin\/reset-password':\s*\{[\s\S]*?'Referrer-Policy':\s*'no-referrer'/)
  assert.match(viteSrc, /'\/admin\/reset-password\/\*\*':\s*\{[\s\S]*?'Referrer-Policy':\s*'no-referrer'/)
})
