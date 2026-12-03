import { spawn, execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

const services = [
  { name: 'server', cwd: path.join(rootDir, 'apps', 'server'), color: '\x1b[36m' },
  { name: 'web', cwd: path.join(rootDir, 'apps', 'web'), color: '\x1b[32m' },
]

const reset = '\x1b[0m'
const children = []
let shuttingDown = false

function prefixLines(stream, prefix, target) {
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      target.write(`${prefix} ${line}\n`)
    }
  })
  stream.on('end', () => {
    if (buffer.length > 0) {
      target.write(`${prefix} ${buffer}\n`)
      buffer = ''
    }
  })
}

function killTree(child) {
  if (!child || child.exitCode !== null || child.killed) return
  if (process.platform === 'win32' && child.pid) {
    try {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' })
      return
    } catch {
      // Fallback to child.kill below
    }
  }
  try {
    child.kill('SIGTERM')
  } catch {
    // Ignore already exited child
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    killTree(child)
  }
  process.exit(exitCode)
}

for (const svc of services) {
  const child = spawn('npm run dev', {
    cwd: svc.cwd,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  })
  children.push(child)

  const tag = `${svc.color}[${svc.name}]${reset}`
  prefixLines(child.stdout, tag, process.stdout)
  prefixLines(child.stderr, tag, process.stderr)

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(`${tag} exited (code=${code ?? 'null'}, signal=${signal ?? 'none'})`)
      shutdown(code && code !== 0 ? code : 1)
    }
  })
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
