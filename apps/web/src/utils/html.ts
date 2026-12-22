const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'b',
  'strong',
  'i',
  'em',
  'u',
  'ul',
  'ol',
  'li',
  'div',
])

/**
 * Allow-list sanitizer for rich-text product descriptions rendered with
 * dangerouslySetInnerHTML. Any construct that looks like a tag (including
 * `<img/src=x/onerror=...>` where `/` separates attributes) is either rebuilt
 * as an attribute-less allowed tag or dropped, and every stray `<` is escaped,
 * so no attribute or unknown element can survive.
 */
const TAG_OR_LT_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(?=[\s/>])[^>]*>|</g

export function sanitizeRichTextHtml(html: string): string {
  if (!html) return ''
  return String(html)
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/<(script|style|iframe|object|embed|template|noscript)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
    .replace(TAG_OR_LT_RE, (full, slash: string | undefined, tagName: string | undefined) => {
      if (!tagName) return '&lt;'
      const lower = tagName.toLowerCase()
      if (!ALLOWED_TAGS.has(lower)) return ''
      if (slash) return `</${lower}>`
      if (lower === 'br') return '<br>'
      return `<${lower}>`
    })
    .trim()
}

export function stripHtmlTags(html: string): string {
  if (!html) return ''
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
