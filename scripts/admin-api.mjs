import { createHash } from 'node:crypto'
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/*
  Local-only image replacement API, mounted by Vite in dev and preview.
  Uploads go to public/media/custom/ and public/edits.json (and are mirrored
  to dist/ so `bun run preview` shows them without a rebuild). Original files
  are never changed.
*/
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC_DIR = path.join(ROOT, 'public')
const DIST_DIR = path.join(ROOT, 'dist')
const EDITS_FILE = path.join(PUBLIC_DIR, 'edits.json')
const CUSTOM_DIR = path.join(PUBLIC_DIR, 'media', 'custom')
const MAX_BYTES = 30 * 1024 * 1024
const ALLOWED_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif'])
const ALLOWED_FOCUS = new Set(['center', 'top', 'bottom'])
const KEY_RE = /^[A-Za-z0-9:_-]{1,180}$/

function isLoopback(req) {
  const addr = req.socket?.remoteAddress ?? ''
  const host = (req.headers.host ?? '').replace(/:\d+$/, '')
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(addr) && ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(host)
}

function isImage(buf, ext) {
  if (ext === 'jpg' || ext === 'jpeg') return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  if (ext === 'png') return buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (ext === 'gif') return buf.length > 6 && buf.subarray(0, 4).toString('ascii') === 'GIF8'
  if (ext === 'webp') return buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP'
  if (ext === 'avif') return buf.length > 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp'
  return false
}

async function distExists() {
  try {
    await access(DIST_DIR)
    return true
  } catch {
    return false
  }
}

async function readEdits() {
  try {
    const parsed = JSON.parse(await readFile(EDITS_FILE, 'utf8'))
    if (parsed && typeof parsed === 'object' && parsed.images && typeof parsed.images === 'object') return parsed
  } catch {
    // Missing or unreadable file: start from an empty list.
  }
  return { images: {} }
}

async function writeEdits(edits) {
  const json = `${JSON.stringify(edits, null, 2)}\n`
  await mkdir(PUBLIC_DIR, { recursive: true })
  await writeFile(EDITS_FILE, json)
  if (await distExists()) await writeFile(path.join(DIST_DIR, 'edits.json'), json)
}

function fileNameFromSrc(src) {
  try {
    return path.basename(new URL(src, 'http://local').pathname)
  } catch {
    return ''
  }
}

async function mirrorDir() {
  const dir = path.join(DIST_DIR, 'media', 'custom')
  await mkdir(dir, { recursive: true })
  return dir
}

async function removeCustom(fileName) {
  if (!fileName || !/^[a-f0-9]{16}\.(jpg|jpeg|png|webp|avif|gif)$/.test(fileName)) return
  await rm(path.join(CUSTOM_DIR, fileName), { force: true })
  if (await distExists()) await rm(path.join(await mirrorDir(), fileName), { force: true })
}

async function saveFile(fileName, data) {
  await mkdir(CUSTOM_DIR, { recursive: true })
  await writeFile(path.join(CUSTOM_DIR, fileName), data)
  if (await distExists()) await writeFile(path.join(await mirrorDir(), fileName), data)
}

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buf.length
    if (size > MAX_BYTES) {
      const err = new Error('too-large')
      err.code = 'TOO_LARGE'
      throw err
    }
    chunks.push(buf)
  }
  return Buffer.concat(chunks)
}

async function handle(req, res) {
  if (!isLoopback(req)) return send(res, 403, { ok: false, error: 'Accesso consentito solo da questo computer.' })
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/admin/image') return send(res, 404, { ok: false, error: 'Not found' })
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    res.setHeader('Allow', 'POST, DELETE')
    return send(res, 405, { ok: false, error: 'Method not allowed' })
  }
  const key = url.searchParams.get('key') ?? ''
  if (!KEY_RE.test(key)) return send(res, 400, { ok: false, error: 'Identificativo immagine non valido.' })

  try {
    if (req.method === 'DELETE') {
      const edits = await readEdits()
      const previous = edits.images[key]
      if (previous) {
        delete edits.images[key]
        await writeEdits(edits)
        await removeCustom(fileNameFromSrc(previous.src))
      }
      return send(res, 200, { ok: true, images: edits.images })
    }

    // Pick an existing photo of the project: JSON { src, focus }.
    if ((req.headers['content-type'] ?? '').toLowerCase().includes('application/json')) {
      const raw = await readBody(req)
      if (raw.length > 16 * 1024) return send(res, 413, { ok: false, error: 'Richiesta troppo grande.' })
      let payload
      try {
        payload = JSON.parse(raw.toString('utf8'))
      } catch {
        return send(res, 400, { ok: false, error: 'Richiesta non valida.' })
      }
      const src = typeof payload?.src === 'string' ? payload.src : ''
      const pickFocus = typeof payload?.focus === 'string' ? payload.focus : 'center'
      if (!ALLOWED_FOCUS.has(pickFocus)) return send(res, 400, { ok: false, error: 'Inquadratura non valida.' })
      if (!/^\/media\/(?!custom\/)[A-Za-z0-9._/-]+$/.test(src) || src.includes('..')) {
        return send(res, 400, { ok: false, error: 'Immagine non valida.' })
      }
      const abs = path.resolve(PUBLIC_DIR, `.${src}`)
      if (!abs.startsWith(path.join(PUBLIC_DIR, 'media') + path.sep)) return send(res, 400, { ok: false, error: 'Immagine non valida.' })
      try {
        await access(abs)
      } catch {
        return send(res, 404, { ok: false, error: 'Immagine non trovata.' })
      }
      const edits = await readEdits()
      const previous = edits.images[key]
      edits.images[key] = { src, focus: pickFocus, updatedAt: new Date().toISOString() }
      await writeEdits(edits)
      if (previous) await removeCustom(fileNameFromSrc(previous.src))
      return send(res, 200, { ok: true, image: edits.images[key], images: edits.images })
    }

    const ext = (url.searchParams.get('ext') ?? '').toLowerCase()
    const focus = url.searchParams.get('focus') ?? 'center'
    if (!ALLOWED_EXT.has(ext)) return send(res, 415, { ok: false, error: 'Formato non supportato. Usa JPG, PNG, WebP, AVIF o GIF.' })
    if (!ALLOWED_FOCUS.has(focus)) return send(res, 400, { ok: false, error: 'Inquadratura non valida.' })

    const data = await readBody(req)
    if (!data.length) return send(res, 400, { ok: false, error: 'File vuoto.' })
    if (!isImage(data, ext)) return send(res, 415, { ok: false, error: 'Il file non sembra un’immagine valida.' })

    const fileName = `${createHash('sha1').update(key).digest('hex').slice(0, 16)}.${ext}`
    const edits = await readEdits()
    const previous = edits.images[key]
    await saveFile(fileName, data)
    edits.images[key] = { src: `/media/custom/${fileName}?v=${Date.now()}`, focus, updatedAt: new Date().toISOString() }
    await writeEdits(edits)
    if (previous) {
      const oldName = fileNameFromSrc(previous.src)
      if (oldName && oldName !== fileName) await removeCustom(oldName)
    }
    return send(res, 200, { ok: true, image: edits.images[key], images: edits.images })
  } catch (err) {
    if (err && err.code === 'TOO_LARGE') return send(res, 413, { ok: false, error: 'L’immagine supera il limite di 30 MB.' })
    console.error('[admin]', err)
    return send(res, 500, { ok: false, error: 'Errore del server locale durante il salvataggio.' })
  }
}

const middleware = (req, res, next) => {
  const pathname = (() => {
    try {
      return new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    } catch {
      return ''
    }
  })()
  if (!pathname.startsWith('/api/admin/')) return next()
  handle(req, res).catch((err) => {
    console.error('[admin]', err)
    if (!res.writableEnded) send(res, 500, { ok: false, error: 'Errore del server locale.' })
  })
}

export function adminApi() {
  return {
    name: 'portfolio-admin-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
