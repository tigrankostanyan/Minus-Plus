import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')

async function loadTsModule(relPath) {
  const fullPath = path.join(srcRoot, relPath)
  const source = fs.readFileSync(fullPath, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    fileName: fullPath,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  })
  const encoded = Buffer.from(outputText, 'utf8').toString('base64')
  return import(`data:text/javascript;base64,${encoded}`)
}

const { consumeEarlySearch, hasSearchRouteChanged } = await loadTsModule('utils/earlySearch.ts')

test('consumeEarlySearch restores pre-hydration window snapshot and runs cleanup once', () => {
  let cleaned = 0
  const fakeWin = {
    __pmEarlySearch: { value: 'Egoo', focused: true, selectionStart: 4 },
    __pmEarlySearchCleanup: () => {
      cleaned += 1
    },
  }

  const snap = consumeEarlySearch(fakeWin, { value: '', focused: false })
  assert.deepEqual(snap, { value: 'Egoo', focused: true, selectionStart: 4 })
  assert.equal(cleaned, 1)
  assert.equal('__pmEarlySearch' in fakeWin, false)
  assert.equal(consumeEarlySearch(fakeWin, { value: '', focused: false }), null)
})

test('consumeEarlySearch falls back to non-empty DOM input value when no snapshot exists', () => {
  const snap = consumeEarlySearch({}, { value: 'Հաց', focused: true })
  assert.deepEqual(snap, { value: 'Հաց', focused: true, selectionStart: 3 })
})

test('hasSearchRouteChanged returns false for unchanged route and true when path, category, or query changes', () => {
  const base = { pathname: '/', urlCategory: 'all', urlQuery: '' }
  assert.equal(hasSearchRouteChanged(base, { ...base }), false)
  assert.equal(hasSearchRouteChanged(base, { ...base, pathname: '/shop' }), true)
  assert.equal(hasSearchRouteChanged(base, { ...base, urlCategory: 'tntesakan' }), true)
  assert.equal(hasSearchRouteChanged(base, { ...base, urlQuery: 'Egoo' }), true)
})
