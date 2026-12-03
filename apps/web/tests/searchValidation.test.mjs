import test from 'node:test'
import assert from 'node:assert/strict'

import {
  SEARCH_ERROR_MESSAGES,
  SEARCH_MAX_LENGTH,
  normalizeSearchQuery,
  sanitizeSearchInput,
  validateSearchSubmit,
} from '../src/utils/searchValidation.ts'

test('sanitizeSearchInput cleans leading/extra spaces while keeping single typing space after words', () => {
  assert.equal(sanitizeSearchInput('   ').value, '')
  assert.equal(sanitizeSearchInput('   կաթ').value, 'կաթ')
  assert.equal(sanitizeSearchInput('կաթ   պանիր').value, 'կաթ պանիր')
  assert.equal(sanitizeSearchInput('կաթ\t\nպանիր').value, 'կաթ պանիր')
  assert.equal(sanitizeSearchInput('կաթ ').value, 'կաթ ')
  assert.equal(sanitizeSearchInput('կաթ  ').value, 'կաթ ')
})

test('sanitizeSearchInput blocks emojis, flags, and ZWJ sequences with emoji error', () => {
  const res1 = sanitizeSearchInput('կաթ😀պանիր')
  assert.equal(res1.value, 'կաթպանիր')
  assert.equal(res1.hadEmoji, true)
  assert.equal(res1.errorCode, 'emoji')
  assert.equal(res1.error, SEARCH_ERROR_MESSAGES.emoji)

  const res2 = sanitizeSearchInput('🇦🇲խնձոր👨‍👩‍👧')
  assert.equal(res2.value, 'խնձոր')
  assert.equal(res2.hadEmoji, true)
  assert.equal(res2.errorCode, 'emoji')
})

test('sanitizeSearchInput blocks disallowed symbols and injection characters', () => {
  const xss = sanitizeSearchInput('<script>alert(1)</script>')
  assert.equal(xss.value, 'scriptalert1script')
  assert.equal(xss.hadInvalidChars, true)
  assert.equal(xss.errorCode, 'invalid_chars')

  const sqli = sanitizeSearchInput("milk' OR 1=1;--")
  assert.equal(sqli.value, 'milk OR 11--')
  assert.equal(sqli.hadInvalidChars, true)

  const symbols = sanitizeSearchInput('պանիր@#$!*()[]{}/\\')
  assert.equal(symbols.value, 'պանիր')
  assert.equal(symbols.errorCode, 'invalid_chars')
})

test('sanitizeSearchInput preserves Armenian, Latin, Cyrillic, numbers, and allowed punctuation', () => {
  const res = sanitizeSearchInput('Թթվասեր 18% - 200գ., կաթ & մածուն, молоко')
  assert.equal(res.value, 'Թթվասեր 18% - 200գ., կաթ & մածուն, молоко')
  assert.equal(res.error, null)
  assert.equal(res.errorCode, null)
})

test('contact mode permits + and # for phone/order lookups while default mode blocks them', () => {
  const defaultMode = sanitizeSearchInput('+374 #PM-102', { mode: 'default' })
  assert.equal(defaultMode.value, '374 PM-102')
  assert.equal(defaultMode.errorCode, 'invalid_chars')

  const contactMode = sanitizeSearchInput('+374 #PM-102', { mode: 'contact' })
  assert.equal(contactMode.value, '+374 #PM-102')
  assert.equal(contactMode.error, null)
})

test('sanitizeSearchInput enforces max length and reports too_long error', () => {
  const longText = 'ա'.repeat(SEARCH_MAX_LENGTH + 15)
  const res = sanitizeSearchInput(longText)
  assert.equal(res.value.length, SEARCH_MAX_LENGTH)
  assert.equal(res.wasTruncated, true)
  assert.equal(res.errorCode, 'too_long')
})

test('validateSearchSubmit rejects empty, whitespace-only, and punctuation-only queries', () => {
  const emptyRes = validateSearchSubmit('')
  assert.equal(emptyRes.ok, false)
  if (!emptyRes.ok) {
    assert.equal(emptyRes.errorCode, 'empty')
    assert.equal(emptyRes.error, SEARCH_ERROR_MESSAGES.empty)
  }

  const spacesRes = validateSearchSubmit('    \t  ')
  assert.equal(spacesRes.ok, false)
  if (!spacesRes.ok) {
    assert.equal(spacesRes.errorCode, 'empty')
  }

  const punctRes = validateSearchSubmit('--- ... &')
  assert.equal(punctRes.ok, false)
  if (!punctRes.ok) {
    assert.equal(punctRes.errorCode, 'no_alphanumeric')
    assert.equal(punctRes.error, SEARCH_ERROR_MESSAGES.no_alphanumeric)
  }

  const validRes = validateSearchSubmit('  կաթ   3.2%  ')
  assert.deepEqual(validRes, { ok: true, value: 'կաթ 3.2%' })
})

test('normalizeSearchQuery returns empty string for invalid/punctuation-only values and trims valid ones', () => {
  assert.equal(normalizeSearchQuery('   '), '')
  assert.equal(normalizeSearchQuery('---'), '')
  assert.equal(normalizeSearchQuery('😀🔥'), '')
  assert.equal(normalizeSearchQuery('  սուրճ  սև  '), 'սուրճ սև')
})
