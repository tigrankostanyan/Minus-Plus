const EMOJI_STRIP_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[\uFE0E\uFE0F\u200D]/gu;
const CONTROL_INVISIBLE_RE =
  /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
const DISALLOWED_DEFAULT_RE = /[^\p{L}0-9 \-.,%&֊]/gu;
const DISALLOWED_CONTACT_RE = /[^\p{L}0-9 \-.,%&+#֊]/gu;
const HAS_ALPHANUMERIC_RE = /[\p{L}0-9]/u;

function sanitizeSearchQuery(raw, { mode = "default", maxLength = 100 } = {}) {
  if (typeof raw !== "string") return "";

  let cleaned = raw
    .normalize("NFKC")
    .replace(EMOJI_STRIP_RE, "")
    .replace(/\s/g, " ")
    .replace(CONTROL_INVISIBLE_RE, "");

  const disallowedRe =
    mode === "contact" ? DISALLOWED_CONTACT_RE : DISALLOWED_DEFAULT_RE;
  cleaned = cleaned
    .replace(disallowedRe, "")
    .replace(/ {2,}/g, " ")
    .trim();

  const safeLimit = Math.max(1, Number(maxLength) || 100);
  if (cleaned.length > safeLimit) {
    cleaned = cleaned.slice(0, safeLimit).trim();
  }

  if (!cleaned || !HAS_ALPHANUMERIC_RE.test(cleaned)) {
    return "";
  }
  return cleaned;
}

module.exports = {
  sanitizeSearchQuery,
};
