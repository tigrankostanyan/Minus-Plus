export const SEARCH_MAX_LENGTH = 80

export type SearchValidationMode = 'default' | 'contact'

export type SearchErrorCode =
  | 'empty'
  | 'no_alphanumeric'
  | 'emoji'
  | 'invalid_chars'
  | 'too_long'

export const SEARCH_ERROR_MESSAGES: Record<SearchErrorCode, string> = {
  empty: 'Պարտադիր դաշտ․ մուտքագրեք որոնվող բառը',
  no_alphanumeric: 'Մուտքագրեք առնվազն մեկ տառ կամ թիվ',
  emoji: 'Սմայլիկները չեն թույլատրվում որոնման դաշտում',
  invalid_chars: 'Անթույլատրելի սիմվոլները չեն թույլատրվում',
  too_long: 'Առավելագույն երկարությունը՝ 80 նիշ',
}

const EMOJI_TEST_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[\uFE0E\uFE0F\u200D]/u
const EMOJI_STRIP_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[\uFE0E\uFE0F\u200D]/gu
const CONTROL_INVISIBLE_RE =
  /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g
const DISALLOWED_DEFAULT_RE = /[^\p{L}0-9 \-.,%&֊]/gu
const DISALLOWED_CONTACT_RE = /[^\p{L}0-9 \-.,%&+#֊]/gu
const HAS_ALPHANUMERIC_RE = /[\p{L}0-9]/u

export interface SanitizeSearchOptions {
  mode?: SearchValidationMode
  maxLength?: number
}

export interface SanitizeSearchResult {
  value: string
  hadEmoji: boolean
  hadInvalidChars: boolean
  wasTruncated: boolean
  error: string | null
  errorCode: SearchErrorCode | null
}

export type ValidateSearchSubmitResult =
  | {
      ok: true
      value: string
    }
  | {
      ok: false
      value: string
      error: string
      errorCode: SearchErrorCode
    }

export function sanitizeSearchInput(
  raw: string,
  options?: SanitizeSearchOptions,
): SanitizeSearchResult {
  const mode = options?.mode ?? 'default'
  const maxLength = Math.max(1, options?.maxLength ?? SEARCH_MAX_LENGTH)
  const input = typeof raw === 'string' ? raw : ''

  const hadEmoji = EMOJI_TEST_RE.test(input)
  let cleaned = input.replace(EMOJI_STRIP_RE, '')

  // Normalize all whitespace variants (tabs, newlines, NBSP) to plain spaces
  // before stripping remaining non-whitespace control/invisible characters.
  cleaned = cleaned.replace(/\s/g, ' ')

  const withoutControl = cleaned.replace(CONTROL_INVISIBLE_RE, '')
  const hadControl = withoutControl !== cleaned
  cleaned = withoutControl

  const disallowedRe =
    mode === 'contact' ? DISALLOWED_CONTACT_RE : DISALLOWED_DEFAULT_RE
  const withoutDisallowed = cleaned.replace(disallowedRe, '')
  const hadDisallowed = withoutDisallowed !== cleaned
  cleaned = withoutDisallowed

  const hadInvalidChars = hadControl || hadDisallowed

  cleaned = cleaned.replace(/ {2,}/g, ' ').replace(/^ +/, '')

  let wasTruncated = false
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength)
    wasTruncated = true
  }

  let errorCode: SearchErrorCode | null = null
  if (hadEmoji) {
    errorCode = 'emoji'
  } else if (hadInvalidChars) {
    errorCode = 'invalid_chars'
  } else if (wasTruncated) {
    errorCode = 'too_long'
  }

  return {
    value: cleaned,
    hadEmoji,
    hadInvalidChars,
    wasTruncated,
    error: errorCode ? SEARCH_ERROR_MESSAGES[errorCode] : null,
    errorCode,
  }
}

export function normalizeSearchQuery(
  raw: string,
  options?: SanitizeSearchOptions,
): string {
  const trimmed = sanitizeSearchInput(raw, options).value.trim()
  if (!trimmed || !HAS_ALPHANUMERIC_RE.test(trimmed)) {
    return ''
  }
  return trimmed
}

export function validateSearchSubmit(
  raw: string,
  options?: SanitizeSearchOptions,
): ValidateSearchSubmitResult {
  const sanitized = sanitizeSearchInput(raw, options)
  const trimmed = sanitized.value.trim()

  if (!trimmed) {
    return {
      ok: false,
      value: '',
      error: SEARCH_ERROR_MESSAGES.empty,
      errorCode: 'empty',
    }
  }

  if (!HAS_ALPHANUMERIC_RE.test(trimmed)) {
    return {
      ok: false,
      value: trimmed,
      error: SEARCH_ERROR_MESSAGES.no_alphanumeric,
      errorCode: 'no_alphanumeric',
    }
  }

  return {
    ok: true,
    value: trimmed,
  }
}
