import test from 'node:test'
import assert from 'node:assert/strict'

import { sanitizeRichTextHtml } from '../src/utils/html.ts'

test('sanitizeRichTextHtml keeps allowed tags and strips their attributes', () => {
  assert.equal(sanitizeRichTextHtml('<p class="x" onclick="1">Hi <b>there</b><br/></p>'), '<p>Hi <b>there</b><br></p>')
})

test('sanitizeRichTextHtml removes slash-separated attribute payloads', () => {
  for (const payload of ['<img/src=x/onerror=0>', '<svg/onload=0>', '<iframe/src=javascript:0>', '<a/href=javascript:0>x</a>']) {
    const out = sanitizeRichTextHtml(payload)
    assert.ok(!/onerror|onload|javascript|<img|<svg|<iframe|<a[\s/>]/i.test(out), `${payload} -> ${out}`)
  }
})

test('sanitizeRichTextHtml escapes stray angle brackets and drops script/comments', () => {
  assert.equal(sanitizeRichTextHtml('<b<img src=x onerror=1>'), '&lt;b')
  assert.equal(sanitizeRichTextHtml('a<script>alert(1)</script>b<!-- c -->'), 'ab')
  assert.equal(sanitizeRichTextHtml('1 < 2'), '1 &lt; 2')
  assert.equal(sanitizeRichTextHtml(''), '')
})
