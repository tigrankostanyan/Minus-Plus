import fs from 'node:fs'
import path from 'node:path'

/**
 * Validates required and recommended production environment variables
 * without printing secret values.
 * Usage:
 *   node scripts/check-prod-env.mjs            (checks apps/server/.env + process.env)
 *   node scripts/check-prod-env.mjs --strict   (fails on recommended warnings too)
 */

const strict = process.argv.includes('--strict')
const envFile = process.env.ENV_FILE || path.resolve('apps/server/.env')

function parseEnvFile(filePath) {
  const result = {}
  if (!fs.existsSync(filePath)) return result
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/)
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    result[key] = val
  }
  return result
}

const fileEnv = parseEnvFile(envFile)
const env = { ...fileEnv, ...process.env }

const WEAK_MARKERS = ['change_me', 'changeme', 'your-secret', 'my-secret', 'secret', 'password', 'example']
function looksPlaceholder(val) {
  const lower = String(val || '').trim().toLowerCase()
  return !lower || WEAK_MARKERS.some((w) => lower === w || lower.startsWith('change_me'))
}

const errors = []
const warnings = []

const requiredKeys = ['DB_NAME', 'DB_USERNAME', 'DB_PASSWORD', 'JWT_SECRET', 'CSRF_SECRET', 'CLIENT_URL']
for (const key of requiredKeys) {
  if (looksPlaceholder(env[key])) {
    errors.push(`${key} is missing or uses a placeholder value`)
  }
}

if (env.JWT_SECRET && env.JWT_SECRET.length < 32) {
  errors.push('JWT_SECRET must be at least 32 characters')
}
if (env.CSRF_SECRET && env.CSRF_SECRET.length < 32) {
  errors.push('CSRF_SECRET must be at least 32 characters')
}
if (env.JWT_SECRET && env.CSRF_SECRET && env.JWT_SECRET === env.CSRF_SECRET) {
  errors.push('CSRF_SECRET must differ from JWT_SECRET')
}
if (!env.REDIS_SECRET && !env.REDIS_SOCKET) {
  errors.push('REDIS_SECRET or REDIS_SOCKET must be configured for production fail-closed caching/rate-limiting')
}
if (env.NODE_ENV !== 'production') {
  warnings.push(`NODE_ENV is "${env.NODE_ENV || 'unset'}" (expected "production" on live server)`)
}
if (env.REQUIRE_ADMIN_MFA === 'false') {
  errors.push('REQUIRE_ADMIN_MFA must not be disabled in production')
}

const recommendedKeys = [
  { key: 'PII_ENCRYPTION_KEY', minHex: 64 },
  { key: 'BACKUP_ENCRYPTION_KEY', minHex: 64 },
  { key: 'INTERNAL_SSR_SECRET', minLength: 32 },
  { key: 'TURNSTILE_SECRET_KEY' },
  { key: 'ADMIN_IP_ALLOWLIST' },
  { key: 'SITE_URL' },
  { key: 'EMAIL_USERNAME' },
  { key: 'EMAIL_PASSWORD' },
]

const isProdEnv = env.NODE_ENV === 'production'
for (const item of recommendedKeys) {
  const v = env[item.key]
  const mustRequireInProd =
    isProdEnv && (item.key === 'PII_ENCRYPTION_KEY' || item.key === 'BACKUP_ENCRYPTION_KEY')
  if (looksPlaceholder(v)) {
    if (mustRequireInProd) {
      errors.push(`${item.key} is required in production (missing or placeholder)`)
    } else {
      warnings.push(`${item.key} is not configured (or uses placeholder)`)
    }
  } else if (item.minHex && !new RegExp(`^[0-9a-fA-F]{${item.minHex}}$`).test(v)) {
    errors.push(`${item.key} must be a ${item.minHex}-char hex string`)
  } else if (item.minLength && String(v).trim().length < item.minLength) {
    errors.push(`${item.key} must be at least ${item.minLength} characters`)
  }
}

const hasTurnstileSecret = !looksPlaceholder(env.TURNSTILE_SECRET_KEY)
const hasTurnstileSiteKey = !looksPlaceholder(env.TURNSTILE_SITE_KEY || env.VITE_TURNSTILE_SITE_KEY)
if (hasTurnstileSecret && !hasTurnstileSiteKey) {
  errors.push('TURNSTILE_SECRET_KEY is configured without TURNSTILE_SITE_KEY (or VITE_TURNSTILE_SITE_KEY)')
} else if (!hasTurnstileSecret && hasTurnstileSiteKey) {
  warnings.push('TURNSTILE_SITE_KEY is configured without TURNSTILE_SECRET_KEY')
}

for (const urlKey of ['CLIENT_URL', 'SITE_URL', 'SERVER_URL', 'ADMIN_URL', 'FRONTEND_URL']) {
  if (env[urlKey] && !env[urlKey].startsWith('https://')) {
    warnings.push(`${urlKey} (${env[urlKey]}) is not HTTPS`)
  }
}

console.log(
  JSON.stringify(
    {
      envFileExists: fs.existsSync(envFile),
      errors,
      warnings,
      status: errors.length > 0 || (strict && warnings.length > 0) ? 'FAIL' : 'PASS',
    },
    null,
    2,
  ),
)

if (errors.length > 0 || (strict && warnings.length > 0)) {
  process.exit(1)
}
