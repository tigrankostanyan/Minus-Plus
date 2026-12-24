import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')

const BACKDROP_TRANSITION =
  'transition-[background-color,backdrop-filter,-webkit-backdrop-filter]'

const FILES = [
  {
    rel: 'components/common/ModalDialog.tsx',
    outerPattern: /className=\{`fixed inset-0 z-\[60\][^`]*`\}/,
    backdropPattern: /aria-hidden="true"[\s\S]{0,160}className=\{`([^`]+)`\}/,
  },
  {
    rel: 'components/admin/ui/AdminModal.tsx',
    outerPattern: /className=\{`fixed inset-0 z-\[100\][^`]*`\}/,
    backdropPattern: /aria-hidden="true"[\s\S]{0,160}className=\{`([^`]+)`\}/,
  },
  {
    rel: 'components/shop/ShopFilterBar.tsx',
    outerPattern: /className=\{`fixed inset-0 z-50 overflow-hidden[^`]*`\}/,
    backdropPattern: /onClick=\{\(\) => setFiltersOpen\(false\)\}[\s\S]{0,120}className=\{`([^`]+)`\}/,
  },
  {
    rel: 'components/admin/OrderDetailModal.tsx',
    outerPattern: /className=\{`fixed inset-0 z-\[100\][^`]*`\}/,
    backdropPattern: /className=\{`(fixed inset-0 transition-\[background-color[^`]+)`\}/,
  },
  {
    rel: 'components/admin/AdminLayout.tsx',
    outerPattern: /className=\{`fixed inset-0 z-50 overscroll-none[^`]*`\}/,
    backdropPattern: /aria-hidden="true"[\s\S]{0,160}className=\{`([^`]+)`\}/,
  },
]

for (const entry of FILES) {
  test(`${entry.rel} transitions backdrop-blur directly without creating a Backdrop Root`, () => {
    const content = fs.readFileSync(path.join(srcRoot, entry.rel), 'utf8')

    const outerMatch = content.match(entry.outerPattern)
    assert.ok(outerMatch, `Expected outer wrapper in ${entry.rel}`)
    assert.doesNotMatch(
      outerMatch[0],
      /transition-opacity|opacity-0|opacity-100/,
      `${entry.rel} outer wrapper must not animate opacity (creates Backdrop Root)`,
    )

    const backdropMatch = content.match(entry.backdropPattern)
    assert.ok(backdropMatch, `Expected backdrop element in ${entry.rel}`)
    const backdropClasses = backdropMatch[1]
    assert.ok(
      backdropClasses.includes(BACKDROP_TRANSITION),
      `${entry.rel} backdrop must use ${BACKDROP_TRANSITION}`,
    )
    assert.ok(
      backdropClasses.includes('backdrop-blur-[0px]'),
      `${entry.rel} backdrop must transition from backdrop-blur-[0px]`,
    )
    assert.doesNotMatch(
      backdropClasses,
      /backdrop-blur-none|opacity-0|opacity-100|transition-all/,
      `${entry.rel} backdrop must not use backdrop-blur-none, opacity-0/100, or transition-all`,
    )
  })
}
