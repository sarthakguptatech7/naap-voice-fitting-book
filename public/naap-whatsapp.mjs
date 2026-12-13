#!/usr/bin/env node
// Naap • Local WhatsApp sender. Requires Node 18+ and wacli (openclaw/wacli).
// Run: node naap-whatsapp.mjs   Stop: Ctrl+C. Unlink in WhatsApp → Linked devices.
import { createServer } from 'node:http'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { closeSync, openSync, writeFileSync, fsyncSync, renameSync, readFileSync, mkdirSync, chmodSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const site = 'https://naap-fitting-book.sarthakgupta496399.chatgpt.site'
const host = '127.0.0.1'
const port = 39741
const base = join(homedir(), '.naap-whatsapp')
const session = join(base, 'session')
const ledger = join(base, 'receipts')
const run = promisify(execFile)
const command = ['--store', session]
const environment = { ...process.env, WACLI_SYNC_MAX_MESSAGES: '1' }

async function cli(args, timeout = 10000) {
  let stdout
  try {
    ;({ stdout } = await run('wacli', [...command, '--json', ...args], {
      timeout, env: environment, maxBuffer: 65536, windowsHide: true, killSignal: 'SIGKILL'
    }))
  } catch (error) {
    if (['ENOENT', 'EACCES'].includes(error.code)) return { missing: true }
    if (error.killed || error.signal) return null
    stdout = error.stdout
  }
  try { return JSON.parse(stdout) } catch { return null }
}

const authenticated = result => result?.success === true && result.data?.authenticated === true

async function authenticate() {
  const state = await cli(['auth', 'status'])
  if (authenticated(state)) return true
  if (state?.missing) {
    console.error('Install wacli from https://github.com/openclaw/wacli and put it on your PATH. On macOS use brew install openclaw/tap/wacli.')
    return false
  }
  console.log('WhatsApp → Linked devices → Link a device. Scan the QR here. Keep this terminal private. The CLI may sync chat data locally.')
  const args = [...command, 'auth', '--idle-exit', '5s']
  const help = await run('wacli', [...command, 'auth', '--help'], { timeout: 5000, env: environment })
  for (const flag of ['--history-days', '--history-max-per-chat']) {
    if (help.stdout.includes(flag)) args.push(flag, '1')
  }
  await new Promise((done, fail) => {
    const child = spawn('wacli', args, { stdio: 'inherit', env: environment, timeout: 180000 })
    child.on('error', fail).on('close', done)
  })
  return authenticated(await cli(['auth', 'status']))
}

function writePrivate(path, data) {
  const fd = openSync(path, 'wx', 0o600)
  try {
    writeFileSync(fd, data)
    fsyncSync(fd)
  } finally { closeSync(fd) }
}

function valid({ id, mobile, text }) {
  return typeof id === 'string' && /^[a-f0-9]{64}$/.test(id) &&
    typeof mobile === 'string' && /^[1-9][0-9]{7,14}$/.test(mobile) &&
    typeof text === 'string' && text.length <= 1800 &&
    /^\*Naap · N[0-9]{3,9} · v1\*\n\s*\S/u.test(text) &&
    !/[\x00-\x09\x0b-\x1f\x7f]/u.test(text) && !/\bdemo\b/i.test(text)
}

// Keep only a digest and outcome. Never re-send if the process lost a response.
export function bridge(token, link, receipts = ledger, invoke = cli) {
  let busy = false
  const expires = Date.now() + 10 * 60 * 1000
  const expected = Buffer.from(token)
  const server = createServer({ requestTimeout: 12000, headersTimeout: 8000, maxHeaderSize: 4096 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    function reply(code, status = 'failed') {
      res.writeHead(code, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ status }))
    }
    if (req.headers.host !== host + ':' + port) return reply(403)
    if (req.method === 'GET' && req.url === link && !req.headers.origin && Date.now() < expires) {
      res.writeHead(302, { Location: site + '/#wa-link=' + token })
      return res.end()
    }
    if (req.headers.origin !== site) return reply(403)
    if (!['/send', '/status'].includes(req.url)) return reply(404)
    res.setHeader('Access-Control-Allow-Origin', site)
    res.setHeader('Vary', 'Origin')
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type, X-Naap-Token',
        'Access-Control-Allow-Private-Network': 'true'
      })
      return res.end()
    }
    if (req.method !== 'POST') return reply(405)
    const key = Buffer.from(req.headers['x-naap-token'] || '')
    if (key.length !== expected.length || !timingSafeEqual(key, expected)) return reply(403)
    if (!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type'] || '')) return reply(415)
    let body
    try {
      const parts = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 8192) return reply(413)
        parts.push(chunk)
      }
      body = JSON.parse(Buffer.concat(parts).toString('utf8'))
      if (!body || typeof body !== 'object' || Array.isArray(body)) return reply(400)
    } catch { return reply(400) }
    if (req.url === '/status') {
      if (busy) return reply(429)
      busy = true
      try {
        if (!authenticated(await invoke(['auth', 'status']))) return reply(503)
        return reply(200, 'ready')
      } catch { return reply(503) } finally { busy = false }
    }
    if (!valid(body)) return reply(400)
    const { id, mobile, text } = body
    const digest = createHash('sha256').update(mobile + '\0' + text).digest('hex')
    const path = join(receipts, id)
    if (busy) return reply(409, 'unknown')
    try {
      writePrivate(path, 'unknown ' + digest)
    } catch (error) {
      if (error.code !== 'EEXIST') return reply(503)
      try {
        const [old, fingerprint] = readFileSync(path, 'utf8').split(' ')
        if (!fingerprint) return reply(409, 'unknown')
        if (fingerprint !== digest) return reply(409)
        if (old === 'sent') return reply(200, 'sent')
        if (old === 'failed') return reply(422)
      } catch {}
      return reply(409, 'unknown')
    }
    busy = true
    try {
      const result = await invoke(['send', 'text', '--to', '+' + mobile, '--message', text, '--no-preview'], 65000)
      const state = result?.success === true && result.data?.sent === true ? 'sent' :
        result?.missing || result?.data?.sent === false ? 'failed' : 'unknown'
      if (state !== 'unknown') {
        const tmp = path + '.tmp'
        writePrivate(tmp, state + ' ' + digest)
        renameSync(tmp, path)
      }
      return reply(state === 'sent' ? 200 : state === 'failed' ? 422 : 409, state)
    } catch { return reply(409, 'unknown') } finally { busy = false }
  })
  server.maxConnections = 12
  return server
}

async function start() {
  process.umask(0o077)
  for (const dir of [base, session, ledger]) {
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    if (process.platform !== 'win32') chmodSync(dir, 0o700)
  }
  if (!await authenticate()) {
    console.error('WhatsApp is not linked. Check your wacli installation or scan the QR on the next run.')
    process.exitCode = 1
    return
  }
  const token = randomBytes(32).toString('base64url')
  const link = '/link/' + randomBytes(24).toString('base64url')
  const local = 'http://' + host + ':' + port + link
  const server = bridge(token, link)
  server.on('error', () => { console.error('Cannot open the local port. Close any other Naap sender first.'); process.exitCode = 1 })
  server.listen(port, host, () => {
    console.log('WhatsApp linked. Leave this window open while sending. Ctrl+C stops the sender.')
    console.log('If Naap does not open, open this private link in your order book browser within 10 minutes. Never share it.\n' + local)
    const launcher = process.platform === 'darwin' ? ['open', local] :
      process.platform === 'win32' ? ['rundll32.exe', 'url.dll,FileProtocolHandler', local] : ['xdg-open', local]
    const child = spawn(launcher[0], launcher.slice(1), { stdio: 'ignore', detached: true })
    child.on('error', () => {})
    child.unref()
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  start().catch(() => { console.error('Could not start Naap. Check wacli and your home folder permissions.'); process.exitCode = 1 })
}
