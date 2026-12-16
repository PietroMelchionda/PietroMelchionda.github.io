// Downloads every page, image and video of https://pietromel.myportfolio.com
// into public/media and writes src/portfolio.json for the local site.
// Run from the project folder: bun scripts/fetch-portfolio.mjs
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const BASE = 'https://pietromel.myportfolio.com'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
const GALLERIES = [
  { slug: 'work', category: 'Projects' },
  { slug: '3d-animation', category: '3D' },
  { slug: 'graphic-design', category: 'Graphic Design' },
]
const CONCURRENCY = 6
const log = (...a) => console.log(...a)
const report = { projects: 0, images: 0, imageBytes: 0, videos: 0, videoBytes: 0, embeds: {}, failures: [], skipped: [] }

function decodeEntities(s = '') {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
}

function stripTags(html = '') {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(div|p|li|h[1-6]|blockquote)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .split('\n')
    .map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

async function fetchText(url, { referer, headers = {}, tries = 3 } = {}) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, ...(referer ? { Referer: referer } : {}), ...headers } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (e) {
      if (i === tries) throw e
      await new Promise((r) => setTimeout(r, 500 * i))
    }
  }
}

function pickRendition(srcset = '', target = 1920) {
  const items = srcset
    .split(',')
    .map((s) => s.trim())
    .map((s) => {
      const m = s.match(/^(\S+)\s+(\d+)w$/)
      return m ? { url: decodeEntities(m[1]), w: Number(m[2]) } : null
    })
    .filter(Boolean)
  if (!items.length) return null
  const below = items.filter((x) => x.w <= target).sort((a, b) => a.w - b.w)
  const pick = below.length ? below[below.length - 1] : items.sort((a, b) => a.w - b.w)[0]
  return pick
}

const extOf = (url) => {
  const m = new URL(url).pathname.match(/\.(jpe?g|png|gif|webp|avif)$/i)
  return m ? '.' + m[1].toLowerCase().replace('jpeg', 'jpg') : '.jpg'
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  async function worker() {
    while (true) {
      const i = next++
      if (i >= items.length) return
      out[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

async function download(url, destRel, { referer } = {}) {
  const dest = join(ROOT, destRel)
  if (existsSync(dest) && statSync(dest).size > 0) return statSync(dest).size
  mkdirSync(dirname(dest), { recursive: true })
  for (let i = 1; i <= 4; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, ...(referer ? { Referer: referer } : {}) } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      if (!buf.length) throw new Error('empty body')
      writeFileSync(dest, buf)
      return buf.length
    } catch (e) {
      if (i === 4) throw e
      await new Promise((r) => setTimeout(r, 800 * i))
    }
  }
}

// ---------------------------------------------------------------------------
// 1. Gallery pages: project order, category, year, cover
log('Reading galleries…')
const galleryEntries = []
for (const g of GALLERIES) {
  const html = await fetchText(`${BASE}/${g.slug}`)
  const parts = html.split('<a class="project-cover').slice(1)
  let count = 0
  for (const part of parts) {
    const href = part.match(/href="\/([^"?#]+)"/)?.[1]
    const title = decodeEntities(part.match(/class="title preserve-whitespace">([\s\S]*?)<\/div>/)?.[1]?.trim() ?? '')
    const year = Number(part.match(/class="date">(\d{4})/)?.[1] ?? 0)
    const srcset = decodeEntities(part.match(/data-srcset="([^"]*)"/)?.[1] ?? '')
    if (!href || !title) continue
    const cover = pickRendition(srcset, 1280) ?? pickRendition(srcset, 1920)
    if (!cover) continue
    galleryEntries.push({ slug: href, title, year, category: g.category, galleryOrder: g.slug, coverUrl: cover.url })
    count++
  }
  log(`  ${g.slug}: ${count} projects (${g.category})`)
}
const seenSlug = new Set()
const entries = galleryEntries.filter((e) => (seenSlug.has(e.slug) ? false : (seenSlug.add(e.slug), true)))
log(`  total unique projects: ${entries.length}`)

// ---------------------------------------------------------------------------
// 2. Project pages: parse modules
async function parseProject(entry, index) {
  const html = await fetchText(`${BASE}/${entry.slug}`)
  const start = html.indexOf('<div id="project-modules">')
  if (start < 0) throw new Error('no #project-modules')
  let end = html.indexOf('<section class="back-to-top', start)
  if (end < 0) end = html.indexOf('</main>', start)
  const body = html.slice(start, end)
  const h1 = decodeEntities(html.match(/<h1 class="title[^>]*>([\s\S]*?)<\/h1>/)?.[1]?.trim() ?? entry.title)

  // Save the cover image now (it comes from the gallery page)
  const coverExt = extOf(entry.coverUrl)
  const coverRel = `public/media/cover/${entry.slug}${coverExt}`
  const coverSize = await download(entry.coverUrl, coverRel)
  report.images++
  report.imageBytes += coverSize

  const chunks = body.split('<div class="project-module module ').slice(1)
  const modules = []
  const imgSeen = new Map()
  let imgCounter = 0

  const saveImage = async (url, width, height) => {
    if (imgSeen.has(url)) return imgSeen.get(url)
    imgCounter++
    const n = String(imgCounter).padStart(2, '0')
    const rel = `public/media/img/${entry.slug}/${n}${extOf(url)}`
    try {
      const size = await download(url, rel, { referer: BASE + '/' })
      report.images++
      report.imageBytes += size
      const item = { src: '/' + rel.replace(/^public\//, ''), width: width || 1920, height: height || Math.round((width || 1920) * 0.75) }
      imgSeen.set(url, item)
      return item
    } catch (e) {
      report.failures.push(`image ${entry.slug} ${url}: ${e.message}`)
      return null
    }
  }

  for (const chunk of chunks) {
    const type = chunk.match(/^([a-z_]+)/)?.[1]
    if (!type || type === 'tree' || type === 'form' || type === 'social_icons') continue

    if (type === 'image') {
      const imgTags = chunk.match(/<img\b[^>]*>/g) ?? []
      const tag = imgTags.find((t) => /data-srcset=|data-src="https?:/.test(t)) ?? imgTags[0] ?? ''
      const srcset = decodeEntities(tag.match(/data-srcset="([^"]*)"/)?.[1] ?? tag.match(/srcset="([^"]*)"/)?.[1] ?? '')
      const single = decodeEntities(tag.match(/data-src="([^"]*)"/)?.[1] ?? tag.match(/src="(https?:[^"]*)"/)?.[1] ?? '')
      let url = pickRendition(srcset, 1920)?.url ?? single
      if (!url || url.startsWith('data:')) continue
      const ratio = Number(chunk.match(/padding-bottom:\s*([0-9.]+)%/)?.[1] ?? 0)
      const W = 1920
      const H = ratio ? Math.round((W * ratio) / 100) : 1280
      const saved = await saveImage(url, W, H)
      if (saved) modules.push({ type: 'image', ...saved })
      continue
    }

    if (type === 'media_collection') {
      const itemParts = chunk.split('<div class="grid__item-container').slice(1)
      const items = []
      for (const part of itemParts) {
        if (!/data-width=/.test(part)) continue
        const w = Number(part.match(/data-width="(\d+)"/)?.[1] ?? 0)
        const h = Number(part.match(/data-height="(\d+)"/)?.[1] ?? 0)
        const srcset = decodeEntities(part.match(/data-srcset="([^"]*)"/)?.[1] ?? '')
        const single = decodeEntities(part.match(/data-src="([^"]*)"/)?.[1] ?? '')
        const url = pickRendition(srcset, 1920)?.url ?? single
        if (!url || url.startsWith('data:')) continue
        const saved = await saveImage(url, w || 1920, h || 1280)
        if (saved) items.push(saved)
      }
      if (items.length) modules.push({ type: 'gallery', items })
      continue
    }

    if (type === 'video') {
      const src = decodeEntities(chunk.match(/<iframe[^>]*src="([^"]+)"/)?.[1] ?? '')
      if (!src) continue
      const ratio = Number(chunk.match(/padding-bottom:\s*([0-9.]+)%/)?.[1] ?? 0)
      const maxW = Number(chunk.match(/max-width:\s*(\d+)px/)?.[1] ?? 0)
      const ccv = src.match(/player\/ccv\/([A-Za-z0-9_-]+)/)?.[1]
      if (ccv) {
        modules.push({ type: 'ccv', id: ccv, aspect: ratio || 56.25, maxWidth: maxW || 0 })
        continue
      }
      const yt = src.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]+)/)?.[1]
      if (yt) {
        modules.push({ type: 'embed', provider: 'youtube', id: yt, url: `https://www.youtube.com/watch?v=${yt}`, embedUrl: src, aspect: ratio || 56.25 })
        continue
      }
      const vm = src.match(/player\.vimeo\.com\/video\/(\d+)/)?.[1]
      if (vm) {
        modules.push({ type: 'embed', provider: 'vimeo', id: vm, url: `https://vimeo.com/${vm}`, embedUrl: src, aspect: ratio || 56.25, maxWidth: maxW || 0 })
        continue
      }
      modules.push({ type: 'embed', provider: 'other', url: src, embedUrl: src, aspect: ratio || 56.25 })
      continue
    }

    if (type === 'embed') {
      const src = decodeEntities(chunk.match(/<iframe[^>]*src="([^"]+)"/)?.[1] ?? '')
      if (!src) continue
      const ratio = Number(chunk.match(/padding-bottom:\s*([0-9.]+)%/)?.[1] ?? 0)
      const yt = src.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]+)/)?.[1]
      if (yt) {
        modules.push({ type: 'embed', provider: 'youtube', id: yt, url: `https://www.youtube.com/watch?v=${yt}`, embedUrl: src, aspect: ratio || 56.25 })
        continue
      }
      const ig = src.match(/instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)/)
      if (ig) {
        modules.push({ type: 'embed', provider: 'instagram', id: ig[2], url: `https://www.instagram.com/${ig[1]}/${ig[2]}/`, embedUrl: src, aspect: ratio || 120 })
        continue
      }
      const vm = src.match(/player\.vimeo\.com\/video\/(\d+)/)?.[1]
      if (vm) {
        modules.push({ type: 'embed', provider: 'vimeo', id: vm, url: `https://vimeo.com/${vm}`, embedUrl: src, aspect: ratio || 56.25 })
        continue
      }
      modules.push({ type: 'embed', provider: 'link', url: src, embedUrl: src, aspect: ratio || 56.25 })
      continue
    }

    if (type === 'text') {
      const after = chunk.slice(chunk.indexOf('class="rich-text'))
      const inner = after.slice(after.indexOf('>') + 1)
      const text = stripTags(inner)
      if (text) modules.push({ type: 'text', text })
      continue
    }
  }

  log(`  [${index + 1}/${entries.length}] ${entry.slug}: ${modules.filter((m) => m.type === 'image').length} img, ${modules.filter((m) => m.type === 'gallery').reduce((n, m) => n + m.items.length, 0)} grid img, ${modules.filter((m) => m.type === 'ccv').length} adobe video, ${modules.filter((m) => m.type === 'embed').length} embeds, ${modules.filter((m) => m.type === 'text').length} text`)

  return {
    slug: entry.slug,
    title: entry.title,
    h1,
    category: entry.category,
    year: entry.year,
    cover: '/' + coverRel.replace(/^public\//, ''),
    modules,
  }
}

log('Parsing project pages and downloading images…')
const projects = []
for (let i = 0; i < entries.length; i++) {
  try {
    projects.push(await parseProject(entries[i], i))
  } catch (e) {
    report.failures.push(`page ${entries[i].slug}: ${e.message}`)
    log(`  ! ${entries[i].slug}: ${e.message}`)
  }
}

// ---------------------------------------------------------------------------
// 3. Adobe CCV videos
const ccvIds = [...new Set(projects.flatMap((p) => p.modules.filter((m) => m.type === 'ccv').map((m) => m.id)))]
log(`Downloading ${ccvIds.length} Adobe videos (mp4 + poster)…`)
const ccvInfo = new Map()
let doneVideos = 0
await mapLimit(ccvIds, 4, async (id) => {
  try {
    const html = await fetchText(`https://www-ccv.adobe.io/v1/player/ccv/${id}/embed?bgcolor=%23191919&lazyLoading=true&api_key=BehancePro2View`, { referer: BASE + '/' })
    const m = html.match(/window\.ccv\$serverData = (\{[\s\S]*?\});/)
    if (!m) throw new Error('no serverData')
    const data = JSON.parse(m[1])
    if (!data.mp4URL) throw new Error('no mp4URL')
    const mp4Rel = `public/media/video/${id}.mp4`
    const mp4Size = await download(data.mp4URL, mp4Rel, { referer: BASE + '/' })
    report.videos++
    report.videoBytes += mp4Size
    let posterPath = null
    if (data.posterframe) {
      try {
        const pRel = `public/media/poster/${id}.jpg`
        const pSize = await download(data.posterframe, pRel, { referer: BASE + '/' })
        report.images++
        report.imageBytes += pSize
        posterPath = '/' + pRel.replace(/^public\//, '')
      } catch {
        /* poster is optional */
      }
    }
    ccvInfo.set(id, {
      src: '/' + mp4Rel.replace(/^public\//, ''),
      poster: posterPath,
      width: data.inputWidth || 0,
      height: data.inputHeight || 0,
      duration: Math.round(data.duration || 0),
    })
    doneVideos++
    if (doneVideos % 10 === 0 || doneVideos === ccvIds.length) log(`  videos ${doneVideos}/${ccvIds.length}`)
  } catch (e) {
    report.failures.push(`ccv ${id}: ${e.message}`)
    ccvInfo.set(id, null)
  }
})

// ---------------------------------------------------------------------------
// 4. External embeds: posters where possible
const embedKeys = new Map()
for (const p of projects) {
  for (const m of p.modules) {
    if (m.type !== 'embed') continue
    const key = `${m.provider}:${m.id ?? m.url}`
    if (!embedKeys.has(key)) embedKeys.set(key, m)
  }
}
log(`Fetching posters for ${embedKeys.size} external embeds…`)
await mapLimit([...embedKeys.values()], 6, async (m) => {
  m.poster = null
  m.thumbnail = null
  if (m.provider === 'youtube' && m.id) {
    const pRel = `public/media/poster/yt_${m.id}.jpg`
    try {
      const size = await download(`https://img.youtube.com/vi/${m.id}/hqdefault.jpg`, pRel)
      report.images++
      report.imageBytes += size
      m.poster = '/' + pRel.replace(/^public\//, '')
    } catch (e) {
      report.failures.push(`yt poster ${m.id}: ${e.message}`)
    }
  } else if (m.provider === 'vimeo' && m.id) {
    try {
      const oembed = await fetchText(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent('https://vimeo.com/' + m.id)}`)
      const thumb = JSON.parse(oembed).thumbnail_url
      if (thumb) {
        const pRel = `public/media/poster/vimeo_${m.id}.jpg`
        const size = await download(thumb, pRel, { referer: BASE + '/' })
        report.images++
        report.imageBytes += size
        m.poster = '/' + pRel.replace(/^public\//, '')
      }
    } catch {
      // try vumbnail as a fallback
      try {
        const pRel = `public/media/poster/vimeo_${m.id}.jpg`
        const size = await download(`https://vumbnail.com/${m.id}.jpg`, pRel)
        report.images++
        report.imageBytes += size
        m.poster = '/' + pRel.replace(/^public\//, '')
      } catch (e) {
        report.failures.push(`vimeo poster ${m.id}: ${e.message}`)
      }
    }
  }
  report.embeds[m.provider] = (report.embeds[m.provider] || 0) + 1
})

// ---------------------------------------------------------------------------
// 5. Resolve CCV references and write src/portfolio.json
for (const p of projects) {
  const out = []
  for (const m of p.modules) {
    if (m.type === 'ccv') {
      const info = ccvInfo.get(m.id)
      if (info) out.push({ type: 'video', ...info, aspect: m.aspect, maxWidth: m.maxWidth || undefined })
      else out.push({ type: 'embed', provider: 'link', url: `${BASE}/${p.slug}`, aspect: m.aspect, unavailable: true })
    } else {
      out.push(m)
    }
  }
  p.modules = out
  delete p.h1
}

const data = {
  source: BASE,
  generatedAt: new Date().toISOString(),
  categories: ['Projects', '3D', 'Graphic Design'],
  projects,
}
writeFileSync(join(ROOT, 'src', 'portfolio.json'), JSON.stringify(data, null, 1))
report.projects = projects.length
writeFileSync(join(ROOT, 'fetch-report.json'), JSON.stringify(report, null, 2))
log('DONE', JSON.stringify({ ...report, failures: report.failures.length }, null, 2))
if (report.failures.length) {
  log('Failures:')
  for (const f of report.failures.slice(0, 40)) log('  -', f)
}
