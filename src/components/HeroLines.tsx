import { motion, useReducedMotion } from 'motion/react'
import { useId, useLayoutEffect, useRef, useState } from 'react'

import { cx } from '../lib/cx'

/*
  Sinuous chrome wires for the home hero. Decorations only (aria-hidden):
  - two thin orbital rings around the chrome knot, the main one with a small
    bead gliding along it;
  - one wavy chrome wire per service label: it comes out from behind the knot
    and ends on a small bead next to the label. The curves start from the real
    label boxes (both languages, any wrapping) and each one gets its own bends,
    so the whole set looks organic and never repeats.
  Wires show from 1280 px up, where there is room around the knot.
  All motion respects prefers-reduced-motion.
*/

type Grad = 'A' | 'B' | 'C' | 'D'

const VIEW = 520
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

/** Iridescent chrome stops, same palette as the knot in Holo.tsx. */
const IRI: [number, string][] = [
  [0, '#3a0bb8'],
  [0.14, '#5b14f5'],
  [0.3, '#a68bff'],
  [0.42, '#ffc4ef'],
  [0.5, '#ffffff'],
  [0.58, '#93ebff'],
  [0.72, '#6a2cff'],
  [0.88, '#3a0bb8'],
  [1, '#2a0790'],
]

/** Centre of the knot inside the 520 viewBox (the knot image sits at 88%, offset 6% from the top). */
const KNOT = { x: 257, y: 247 }
const GRADS: Grad[] = ['A', 'B', 'C', 'D']

type Wire = { key: string; d: string; bx: number; by: number; grad: Grad; delay: number; dur: number; seed: number }

/** Stable pseudo-random value in [0, 1) for a text seed. */
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}
const rand = (seed: number, n: number) => {
  const x = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453
  return x - Math.floor(x)
}

const f = (n: number) => n.toFixed(1)

/** Smooth cubic path through points (Catmull-Rom). */
function smooth(points: [number, number][]) {
  let d = `M ${f(points[0][0])} ${f(points[0][1])}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d
}

/** Builds an organic wavy wire from behind the knot to the bead at (bx, by). */
function makeWire(key: string, bx: number, by: number): string {
  const s = hash(key)
  const dx = bx - KNOT.x
  const dy = by - KNOT.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  /* Start well inside the knot, so the wire always comes out from behind it. */
  const r0 = 14 + rand(s, 1) * 24
  const ax = KNOT.x + ux * r0
  const ay = KNOT.y + uy * r0
  const cx = bx - ax
  const cy = by - ay
  const L = Math.hypot(cx, cy) || 1
  const vx = cx / L
  const vy = cy / L
  const nx = -vy
  const ny = vx
  const lobes = Math.max(2, Math.round(L / 88))
  const wave = (L / lobes) * (0.12 + rand(s, 2) * 0.05)
  const bend = L * (0.02 + rand(s, 3) * 0.035) * (rand(s, 4) < 0.5 ? -1 : 1)
  const steps = lobes * 2
  const points: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const off = (i === 0 || i === steps ? 0 : Math.sin(Math.PI * lobes * t) * wave) + bend * Math.sin(Math.PI * t)
    points.push([ax + cx * t + nx * off, ay + cy * t + ny * off])
  }
  return smooth(points)
}

/** Reads the real label boxes and builds one wire per label. */
function measure(host: HTMLElement | null): Wire[] {
  if (!host || typeof window === 'undefined') return []
  if (!window.matchMedia('(min-width: 1280px)').matches) return []
  const wrap = host.getBoundingClientRect()
  if (wrap.width < 2) return []
  const k = VIEW / wrap.width
  const list = host.querySelector('[data-hero-tags]')
  if (!list) return []
  const out: Wire[] = []
  let i = 0
  for (const li of list.querySelectorAll('li[data-tag]')) {
    const key = li.getAttribute('data-tag')
    if (!key) continue
    const range = document.createRange()
    range.selectNodeContents(li)
    const boxes = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    if (!boxes.length) continue
    const top = Math.min(...boxes.map((r) => r.top))
    const bottom = Math.max(...boxes.map((r) => r.bottom))
    const left = Math.min(...boxes.map((r) => r.left))
    const right = Math.max(...boxes.map((r) => r.right))
    let bx: number
    let by: number
    if (top - wrap.top >= wrap.height - 2) {
      /* Label under the knot: bead above the text, on its horizontal centre. */
      bx = ((left + right) / 2 - wrap.left) * k
      by = (top - wrap.top) * k - 11
    } else if ((left + right) / 2 < wrap.left + wrap.width / 2) {
      /* Label on the left: bead at the right end of the text. */
      bx = (right - wrap.left) * k + 9
      by = ((top + bottom) / 2 - wrap.top) * k
    } else {
      /* Label on the right: bead at the left end of the text. */
      bx = (left - wrap.left) * k - 9
      by = ((top + bottom) / 2 - wrap.top) * k
    }
    const h = hash(key)
    out.push({
      key,
      d: makeWire(key, bx, by),
      bx,
      by,
      grad: GRADS[Math.floor(hash(key + 'g') * GRADS.length) % GRADS.length],
      delay: 0.3 + i * 0.085,
      dur: 1 + rand(h, 7) * 0.35,
      seed: h,
    })
    i++
  }
  return out
}

function Chrome({
  d,
  grad,
  w,
  delay,
  dur,
  reduce,
  url,
}: {
  d: string
  grad: Grad
  w: number
  delay: number
  dur: number
  reduce: boolean
  url: (s: string) => string
}) {
  const draw = reduce
    ? ({ animate: { pathLength: 1, opacity: 1 } } as const)
    : ({
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
        transition: { duration: dur, delay, ease: EASE },
      } as const)
  return (
    <>
      <motion.path d={d} fill="none" stroke={url('edge')} strokeWidth={w + 2} strokeLinecap="round" {...draw} />
      <motion.path d={d} fill="none" stroke={url(`g${grad}`)} strokeWidth={w} strokeLinecap="round" {...draw} />
      <motion.path
        d={d}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.8}
        strokeWidth={Math.max(0.8, w * 0.22)}
        strokeLinecap="round"
        filter={url('soft')}
        transform="translate(-0.7 -0.8)"
        {...draw}
      />
    </>
  )
}

function Bead({ x, y, delay, seed, reduce, url }: { x: number; y: number; delay: number; seed: number; reduce: boolean; url: (s: string) => string }) {
  return (
    <motion.g
      initial={reduce ? undefined : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay, ease: 'easeOut' }}
    >
      <motion.circle
        cx={x}
        cy={y}
        r={15}
        fill={url('halo')}
        initial={reduce ? { opacity: 0.7 } : { opacity: 0 }}
        animate={{ opacity: reduce ? 0.7 : [0.55, 1, 0.55] }}
        transition={reduce ? { duration: 0.5, delay } : { duration: 4.4 + seed * 2.6, repeat: Infinity, ease: 'easeInOut', delay }}
      />
      <circle cx={x} cy={y} r={5.8} fill={url('orb')} stroke="#fff" strokeOpacity={0.7} strokeWidth={1.1} />
    </motion.g>
  )
}

export function HeroLines({ className }: { className?: string }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (s: string) => `${raw}-${s}`
  const url = (s: string) => `url(#${id(s)})`
  const reduce = !!useReducedMotion()
  const ref = useRef<SVGSVGElement>(null)
  const [wires, setWires] = useState<Wire[]>([])

  useLayoutEffect(() => {
    const host = ref.current?.parentElement ?? null
    if (!host) return
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setWires(measure(host)))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(host)
    const tags = host.querySelector('[data-hero-tags]')
    const mo = new MutationObserver(update)
    if (tags) mo.observe(tags, { childList: true, subtree: true, characterData: true })
    const mq = window.matchMedia('(min-width: 1280px)')
    mq.addEventListener('change', update)
    window.addEventListener('resize', update)
    document.fonts?.ready.then(update).catch(() => {})
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      mo.disconnect()
      mq.removeEventListener('change', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <svg
      ref={ref}
      data-hero-lines
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      className={cx('pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible', className)}
    >
      <defs>
        <linearGradient id={id('gA')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="520" y2="520">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('gB')} gradientUnits="userSpaceOnUse" x1="520" y1="0" x2="0" y2="520">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('gC')} gradientUnits="userSpaceOnUse" x1="0" y1="520" x2="520" y2="0">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('gD')} gradientUnits="userSpaceOnUse" x1="0" y1="260" x2="520" y2="260">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('edge')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="520" y2="520">
          <stop offset="0" stopColor="#3a0db8" />
          <stop offset="1" stopColor="#0e0333" />
        </linearGradient>
        <radialGradient id={id('orb')} cx="0.5" cy="0.5" r="0.55" fx="0.34" fy="0.28">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.14" stopColor="#f5edff" />
          <stop offset="0.38" stopColor="#b9a2ff" />
          <stop offset="0.66" stopColor="#5b14f5" />
          <stop offset="0.9" stopColor="#2a0790" />
          <stop offset="1" stopColor="#12033f" />
        </radialGradient>
        <radialGradient id={id('halo')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#b9a2ff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#b9a2ff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#b9a2ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('rim')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.6" stopColor="#12033f" stopOpacity="0" />
          <stop offset="0.85" stopColor="#2a0790" stopOpacity="0.38" />
          <stop offset="1" stopColor="#0e0333" stopOpacity="0.8" />
        </radialGradient>
        <radialGradient id={id('shine')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#ffc4ef" stopOpacity="0.4" />
          <stop offset="1" stopColor="#93ebff" stopOpacity="0" />
        </radialGradient>
        <filter id={id('soft')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
        <filter id={id('glow')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
      </defs>

      {/* Thin orbital rings around the knot, with a small bead gliding on the main one */}
      <g transform="rotate(-18 260 262)">
        <motion.g initial={reduce ? undefined : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: 0.35 }}>
          <ellipse cx="260" cy="262" rx="236" ry="94" fill="none" stroke={url('gC')} strokeWidth="8" opacity="0.12" filter={url('glow')} />
          <ellipse cx="260" cy="262" rx="236" ry="94" fill="none" stroke={url('edge')} strokeWidth="3" strokeOpacity="0.62" />
          <ellipse cx="260" cy="262" rx="236" ry="94" fill="none" stroke={url('gC')} strokeWidth="1.9" />
          <ellipse cx="258.8" cy="260.8" rx="236" ry="94" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.6" filter={url('soft')} />
        </motion.g>
        {!reduce && (
          <g>
            <animateMotion dur="30s" repeatCount="indefinite" path="M 496 262 A 236 94 0 1 1 24 262 A 236 94 0 1 1 496 262" />
            <circle r="12" fill={url('halo')} />
            <circle r="4.2" fill={url('orb')} stroke="#fff" strokeOpacity="0.7" strokeWidth="0.9" />
          </g>
        )}
      </g>
      <g transform="rotate(32 260 260)">
        <motion.ellipse
          cx="260"
          cy="260"
          rx="210"
          ry="118"
          fill="none"
          stroke={url('gA')}
          strokeWidth="1.2"
          opacity="0.42"
          initial={reduce ? undefined : { opacity: 0 }}
          animate={{ opacity: 0.42 }}
          transition={{ duration: 1.2, delay: 0.5 }}
        />
      </g>

      {/* One organic wavy wire per service label, from the knot to a bead next to the text */}
      <g className="hidden xl:block">
        {wires.map((w) => (
          <g key={w.key}>
            <Chrome d={w.d} grad={w.grad} w={4} delay={w.delay} dur={w.dur} reduce={reduce} url={url} />
            <Bead x={w.bx} y={w.by} delay={w.delay + w.dur * 0.8} seed={w.seed} reduce={reduce} url={url} />
          </g>
        ))}
        {/* Chrome sphere in front of the wire roots and behind the knot image (z-10), so the wires seem to come out of it */}
        <motion.g
          initial={reduce ? undefined : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
        >
          <circle cx={KNOT.x} cy={KNOT.y} r="67" fill={url('halo')} />
          <circle cx={KNOT.x} cy={KNOT.y} r="46" fill={url('orb')} />
          <circle cx={KNOT.x} cy={KNOT.y} r="46" fill={url('rim')} />
          <ellipse cx={KNOT.x - 13} cy={KNOT.y - 17} rx="18" ry="10.5" fill={url('shine')} transform={`rotate(-30 ${KNOT.x - 13} ${KNOT.y - 17})`} />
          <ellipse cx={KNOT.x + 10} cy={KNOT.y + 24} rx="24" ry="11" fill={url('gB')} opacity="0.55" transform={`rotate(-18 ${KNOT.x + 10} ${KNOT.y + 24})`} />
          <circle cx={KNOT.x} cy={KNOT.y} r="46" fill="none" stroke={url('gC')} strokeWidth="1.1" opacity="0.75" />
        </motion.g>
      </g>
    </svg>
  )
}
