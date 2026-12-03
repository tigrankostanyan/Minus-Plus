import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createGzip } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const serverDir = path.resolve(process.cwd(), 'apps/server')
require(path.join(serverDir, 'node_modules/dotenv')).config({
  path: path.join(serverDir, '.env'),
})

function findMysqldump() {
  if (process.env.MYSQLDUMP_PATH && fs.existsSync(process.env.MYSQLDUMP_PATH)) {
    return process.env.MYSQLDUMP_PATH
  }
  const mamp = 'C:/MAMP/bin/mysql/bin/mysqldump.exe'
  if (process.platform === 'win32' && fs.existsSync(mamp)) return mamp
  return 'mysqldump'
}

function getBackupKey() {
  const raw = process.env.BACKUP_ENCRYPTION_KEY || ''
  const trimmed = raw.trim()
  if (/^[0-9a-f]{64}$/i.test(trimmed)) return Buffer.from(trimmed, 'hex')
  if (trimmed) {
    const b64 = Buffer.from(trimmed, 'base64')
    if (b64.length === 32) return b64
  }
  return null
}

async function main() {
  const backupDir = path.resolve(
    process.cwd(),
    process.env.BACKUP_DIR || '../plus-minus-backups',
  )
  fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 })

  const host = process.env.DB_HOST === 'localhost' ? '127.0.0.1' : process.env.DB_HOST
  const port = String(process.env.DB_PORT || 3306)
  const dbName = process.env.DB_NAME
  const dbUser = process.env.DB_USERNAME
  if (!dbName || !dbUser) {
    console.error('[db:backup] DB_NAME and DB_USERNAME must be set')
    process.exit(1)
  }

  const key = getBackupKey()
  if (!key && process.env.NODE_ENV === 'production') {
    console.error('[db:backup] BACKUP_ENCRYPTION_KEY (64-char hex or 32-byte base64) is required in production')
    process.exit(1)
  }
  if (!key) {
    console.warn('[db:backup] WARNING: BACKUP_ENCRYPTION_KEY not set — writing unencrypted backup (dev only)')
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const dumpBin = findMysqldump()
  const dumpProc = spawn(
    dumpBin,
    ['-h', host, '-P', port, '-u', dbUser, '--single-transaction', '--routines', '--triggers', dbName],
    {
      env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )

  let stderrText = ''
  dumpProc.stderr.on('data', (chunk) => {
    stderrText += chunk.toString('utf8')
  })
  const exitPromise = new Promise((resolve, reject) => {
    dumpProc.on('error', reject)
    dumpProc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`mysqldump exited with code ${code}: ${stderrText.trim()}`))
    })
  })

  const gzip = createGzip({ level: 6 })
  let outFile
  if (key) {
    outFile = path.join(backupDir, `${dbName}_${stamp}.sql.gz.enc`)
    const tmpEncFile = `${outFile}.tmp`
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    const tmpOut = fs.createWriteStream(tmpEncFile, { mode: 0o600 })
    await Promise.all([
      pipeline(dumpProc.stdout, gzip, cipher, tmpOut),
      exitPromise,
    ])
    const tag = cipher.getAuthTag()
    // Format: "PMBK1" (5B) + iv (12B) + tag (16B) + ciphertext (streamed)
    const finalOut = fs.createWriteStream(outFile, { mode: 0o600 })
    finalOut.write(Buffer.concat([Buffer.from('PMBK1'), iv, tag]))
    await pipeline(fs.createReadStream(tmpEncFile), finalOut)
    fs.unlinkSync(tmpEncFile)
  } else {
    outFile = path.join(backupDir, `${dbName}_${stamp}.sql.gz`)
    const outStream = fs.createWriteStream(outFile, { mode: 0o600 })
    await Promise.all([
      pipeline(dumpProc.stdout, gzip, outStream),
      exitPromise,
    ])
  }

  // Rotation: keep recent N days
  const retentionDays = Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS || 14))
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000
  let pruned = 0
  for (const name of fs.readdirSync(backupDir)) {
    if (!name.startsWith(`${dbName}_`)) continue
    const full = path.join(backupDir, name)
    if (fs.statSync(full).mtimeMs < cutoffMs) {
      fs.unlinkSync(full)
      pruned++
    }
  }

  console.log(
    JSON.stringify({
      event: 'db_backup_complete',
      file: outFile,
      bytes: fs.statSync(outFile).size,
      encrypted: Boolean(key),
      prunedOldBackups: pruned,
    }),
  )
}

main().catch((err) => {
  console.error('[db:backup] Failed:', err?.message || err)
  process.exit(1)
})
