import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createGunzip } from 'node:zlib'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const serverDir = path.resolve(process.cwd(), 'apps/server')
require(path.join(serverDir, 'node_modules/dotenv')).config({
  path: path.join(serverDir, '.env'),
})

function findMysqlClient() {
  if (process.env.MYSQL_BIN_PATH && fs.existsSync(process.env.MYSQL_BIN_PATH)) {
    return process.env.MYSQL_BIN_PATH
  }
  const mamp = 'C:/MAMP/bin/mysql/bin/mysql.exe'
  if (process.platform === 'win32' && fs.existsSync(mamp)) return mamp
  return 'mysql'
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
  const args = process.argv.slice(2)
  const fileArg = args.find((a) => !a.startsWith('--'))
  const verifyOnly = args.includes('--verify-only')
  const confirmed = args.includes('--confirm')

  if (!fileArg) {
    console.error('Usage: node scripts/restore-db.mjs <backup-file> [--verify-only | --confirm]')
    process.exit(1)
  }
  if (!verifyOnly && !confirmed) {
    console.error('Refusing destructive restore without --confirm (or pass --verify-only to test integrity).')
    process.exit(1)
  }

  const resolvedFile = path.resolve(fileArg)
  const streams = []
  if (fileArg.endsWith('.enc')) {
    const key = getBackupKey()
    if (!key) {
      console.error('BACKUP_ENCRYPTION_KEY is required to decrypt .enc backup')
      process.exit(1)
    }
    const fd = fs.openSync(resolvedFile, 'r')
    const header = Buffer.alloc(33)
    const bytesRead = fs.readSync(fd, header, 0, 33, 0)
    fs.closeSync(fd)
    if (bytesRead < 33 || header.subarray(0, 5).toString('utf8') !== 'PMBK1') {
      throw new Error('Invalid encrypted backup header')
    }
    const iv = header.subarray(5, 17)
    const tag = header.subarray(17, 33)
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    streams.push(fs.createReadStream(resolvedFile, { start: 33 }), decipher)
  } else {
    streams.push(fs.createReadStream(resolvedFile))
  }

  if (fileArg.includes('.sql.gz')) {
    streams.push(createGunzip())
  }

  let sqlBytes = 0
  let headerSample = ''
  const inspectStream = new Transform({
    transform(chunk, _enc, cb) {
      sqlBytes += chunk.length
      if (headerSample.length < 4096) {
        headerSample += chunk.toString('utf8', 0, Math.min(chunk.length, 4096 - headerSample.length))
      }
      cb(null, verifyOnly ? null : chunk)
    },
  })
  streams.push(inspectStream)

  if (verifyOnly) {
    inspectStream.resume()
    await pipeline(...streams)
    if (!headerSample.includes('CREATE TABLE') && !headerSample.includes('MySQL dump')) {
      throw new Error('Backup payload does not look like a valid MySQL dump')
    }
    console.log(
      JSON.stringify({
        event: 'db_backup_verified',
        file: resolvedFile,
        sqlBytes,
      }),
    )
    return
  }

  const host = process.env.DB_HOST === 'localhost' ? '127.0.0.1' : process.env.DB_HOST
  const port = String(process.env.DB_PORT || 3306)
  const dbName = process.env.DB_NAME
  const dbUser = process.env.DB_USERNAME
  const mysqlProc = spawn(findMysqlClient(), ['-h', host, '-P', port, '-u', dbUser, dbName], {
    env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || '' },
    stdio: ['pipe', 'ignore', 'pipe'],
  })

  let stderrText = ''
  mysqlProc.stderr.on('data', (chunk) => {
    stderrText += chunk.toString('utf8')
  })
  const exitPromise = new Promise((resolve, reject) => {
    mysqlProc.on('error', reject)
    mysqlProc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`mysql exited with code ${code}: ${stderrText.trim()}`))
    })
  })

  await Promise.all([
    pipeline(...streams, mysqlProc.stdin),
    exitPromise,
  ])

  console.log(JSON.stringify({ event: 'db_restore_complete', dbName, sqlBytes }))
}

main().catch((err) => {
  console.error('[db:restore] Failed:', err?.message || err)
  process.exit(1)
})
