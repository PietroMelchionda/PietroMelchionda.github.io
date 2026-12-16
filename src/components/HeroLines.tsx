import { motion, useReducedMotion } from 'motion/react'
import { useId, useLayoutEffect, useRef, useState } from 'react'

import { cx } from '../lib/cx'

/*
  Sinuous chrome lines for the home hero. Decorations only (aria-hidden):
  - two thin orbital rings around the chrome knot, one with a small bead
    gliding along it;
  - one wavy chrome wire per service label that comes out from behind the
    knot and ends on a small bead next to the label;
  - three longer ribbons that flow from the knot into the empty space on the
    right, with two little sparkles.
  Wires are measured against the real label boxes (both languages, any
  wrapping) and show from 1280 px up, where there is room around the knot.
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

/* Wire templates, as offsets from the bead at the label end:
   start, control 1, control 2, middle point, control 3, control 4. */
const LEFT_T = [
  [214, 90, 160, 66, 136, -10, 82, -12, 46, -14, 42, 44],
  [184, 24, 136, 38, 114, -38, 66, -30, 36, -25, 38, 30],
  [204, -62, 158, -78, 128, -10, 80, 2, 44, 11, 36, 28],
]
const RIGHT_T = [
  [-192, 56, -140, 46, -114, -28, -66, -24, -28, -20, -24, 26],
  [-142, -14, -92, -24, -70, 48, -28, 38, -4, 32, -8, 14],
  [-162, 30, -114, 42, -82, -26, -40, -14, -12, -6, -6, 10],
]
const BELOW_T = [
  [122, -108, 86, -76, 82, -32, 42, -36, 12, -39, 8, -12],
  [56, -124, 18, -90, -12, -66, 20, -38, 40, -22, 20, -14],
  [-112, -104, -84, -64, -58, -30, -22, -34, 4, -37, 2, -14],
]

type Wire = { key: string; d: string; bx: number; by: number; grad: Grad; delay: number }
type Ribbon = { key: string; d: string; bx?: number; by?: number; grad: Grad; w: number; delay: number }

const FLOW: Ribbon[] = [
  {
    key: 'flow-1',
    d: 'M 352 190 C 420 150 466 104 540 112 C 606 120 648 168 716 128 C 778 90 840 76 906 112 C 950 136 982 150 1004 134 C 1036 116 1076 96 1108 112 C 1138 126 1156 144 1178 130 C 1204 118 1236 116 1266 126 C 1300 138 1334 144 1376 132 C 1410 124 1440 128 1470 122',
    bx: 1474,
    by: 121,
    grad: 'D',
    w: 6,
    delay: 0.65,
  },
  {
    key: 'flow-2',
    d: 'M 168 108 C 126 86 92 132 52 114 C 12 96 -20 72 -56 104 C -84 128 -104 140 -122 120',
    grad: 'D',
    w: 5.6,
    delay: 0.8,
  },
  {
    key: 'flow-3',
    d: 'M 370 410 C 410 440 440 470 486 462 C 524 455 532 500 568 502 C 596 503 606 528 632 530',
    bx: 636,
    by: 530,
    grad: 'D',
    w: 5.6,
    delay: 0.95,
  },
]

const f = (n: number) => n.toFixed(1)

function curve(bx: number, by: number, o: number[]) {
  const p = (i: number) => `${f(bx + o[i])} ${f(by + o[i + 1])}`
  return `M ${p(0)} C ${p(2)} ${p(4)} ${p(6)} C ${p(8)} ${p(10)} ${f(bx)} ${f(by)}`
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
  const items = [...list.querySelectorAll('li')].filter((li) => !li.querySelector('ul'))
  const left: { y: number; x: number; b: number }[] = []
  const right: { y: number; x: number; b: number }[] = []
  const below: { y: number; x: number; b: number; first: number }[] = []
  for (const li of items) {
    const range = document.createRange()
    range.selectNodeContents(li)
    const boxes = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    if (!boxes.length) continue
    const first = Math.min(...boxes.map((r) => r.top))
    const last = Math.max(...boxes.map((r) => r.bottom))
    const l = (Math.min(...boxes.map((r) => r.left)) - wrap.left) * k
    const rr = (Math.max(...boxes.map((r) => r.right)) - wrap.left) * k
    const t = (first - wrap.top) * k
    const b = (last - wrap.top) * k
    if (rr <= 6) left.push({ y: (t + b) / 2, x: rr, b: rr + 9 })
    else if (l >= VIEW - 6) right.push({ y: (t + b) / 2, x: l, b: l - 9 })
    else below.push({ y: t, x: (l + rr) / 2, b: (l + rr) / 2, first })
  }
  const byY = (a: { y: number }, b: { y: number }) => a.y - b.y
  left.sort(byY)
  right.sort(byY)
  below.sort((a, b) => a.x - b.x)
  const wires: Wire[] = []
  const sideGrads: Grad[] = ['A', 'C', 'B']
  left.forEach((p, i) => {
    if (i >= LEFT_T.length) return
    wires.push({ key: `l-${i}`, d: curve(p.b, p.y, LEFT_T[i]), bx: p.b, by: p.y, grad: sideGrads[i], delay: 0.35 + i * 0.09 })
  })
  right.forEach((p, i) => {
    if (i >= RIGHT_T.length) return
    wires.push({ key: `r-${i}`, d: curve(p.b, p.y, RIGHT_T[i]), bx: p.b, by: p.y, grad: sideGrads[(i + 1) % 3], delay: 0.42 + i * 0.09 })
  })
  /* Below wires only when the three labels sit in one spread row (the row is staggered a little). */
  const tops = below.map((p) => p.first)
  const sameRow = below.length === 3 && Math.max(...tops) - Math.min(...tops) < 14
  const spread = sameRow && below[0].x < VIEW * 0.32 && below[1].x > VIEW * 0.34 && below[1].x < VIEW * 0.66 && below[2].x > VIEW * 0.68
  if (spread) {
    below.forEach((p, i) => {
      wires.push({ key: `b-${i}`, d: curve(p.b, p.y - 9, BELOW_T[i]), bx: p.b, by: p.y - 9, grad: sideGrads[(i + 2) % 3], delay: 0.5 + i * 0.09 })
    })
  }
  return wires
}

function Chrome({
  d,
  grad,
  w,
  delay,
  reduce,
  glow = false,
  url,
}: {
  d: string
  grad: Grad
  w: number
  delay: number
  reduce: boolean
  glow?: boolean
  url: (s: string) => string
}) {
  const draw = reduce
    ? ({ animate: { pathLength: 1, opacity: 1 } } as const)
    : ({
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
        transition: { duration: 1.05, delay, ease: EASE },
      } as const)
  const g = url(`g${grad}`)
  return (
    <>
      {glow && (
        <motion.path
          d={d}
          fill="none"
          stroke={g}
          strokeWidth={w + 10}
          strokeLinecap="round"
          filter={url('glow')}
          initial={reduce ? undefined : { opacity: 0 }}
          animate={{ opacity: 0.22 }}
          transition={{ duration: 0.9, delay }}
        />
      )}
      <motion.path d={d} fill="none" stroke={url('edge')} strokeWidth={w + 2.6} strokeLinecap="round" {...draw} />
      <motion.path d={d} fill="none" stroke={g} strokeWidth={w} strokeLinecap="round" {...draw} />
      <motion.path
        d={d}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.85}
        strokeWidth={Math.max(0.9, w * 0.24)}
        strokeLinecap="round"
        filter={url('soft')}
        transform="translate(-0.8 -0.9)"
        {...draw}
      />
    </>
  )
}

function Bead({ x, y, delay, reduce, url }: { x: number; y: number; delay: number; reduce: boolean; url: (s: string) => string }) {
  return (
    <motion.g
      initial={reduce ? undefined : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45, delay, ease: 'easeOut' }}
    >
      <circle cx={x} cy={y} r={16} fill={url('halo')} />
      <circle cx={x} cy={y} r={6.2} fill={url('orb')} stroke="#fff" strokeOpacity={0.65} strokeWidth={1.1} />
    </motion.g>
  )
}

function Sparkle({ x, y, s, delay, reduce, url }: { x: number; y: number; s: number; delay: number; reduce: boolean; url: (s: string) => string }) {
  const d = 'M 0 -12 C 1.5 -4 4 -1.5 12 0 C 4 1.5 1.5 4 0 12 C -1.5 4 -4 1.5 -12 0 C -4 -1.5 -1.5 -4 0 -12 Z'
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <motion.path
        d={d}
        fill={url('gB')}
        stroke="#2a0790"
        strokeWidth={1.2 / s}
        initial={reduce ? undefined : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay, ease: EASE }}
      />
    </g>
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
        <linearGradient id={id('gA')} x1="0" y1="0" x2="1" y2="1">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('gB')} x1="1" y1="0" x2="0" y2="1">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('gC')} x1="0" y1="1" x2="1" y2="0">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('gD')} x1="0" y1="0" x2="1" y2="0">
          {IRI.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id('edge')} x1="0" y1="0" x2="1" y2="1">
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
        <filter id={id('soft')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
        <filter id={id('glow')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
      </defs>

      {/* Orbital rings around the knot, with a bead gliding on the main one */}
      <g transform="rotate(-18 260 262)">
        <motion.g initial={reduce ? undefined : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: 0.35 }}>
          <ellipse cx="260" cy="262" rx="236" ry="94" fill="none" stroke={url('gC')} strokeWidth="9" opacity="0.18" filter={url('glow')} />
          <ellipse cx="260" cy="262" rx="236" ry="94" fill="none" stroke={url('edge')} strokeWidth="3.8" strokeOpacity="0.8" />
          <ellipse cx="260" cy="262" rx="236" ry="94" fill="none" stroke={url('gC')} strokeWidth="2.4" />
          <ellipse cx="258.6" cy="260.6" rx="236" ry="94" fill="none" stroke="#fff" strokeOpacity="0.65" strokeWidth="0.7" filter={url('soft')} />
        </motion.g>
        {!reduce && (
          <g>
            <animateMotion dur="26s" repeatCount="indefinite" path="M 496 262 A 236 94 0 1 1 24 262 A 236 94 0 1 1 496 262" />
            <circle r="15" fill={url('halo')} />
            <circle r="4.8" fill={url('orb')} stroke="#fff" strokeOpacity="0.7" strokeWidth="1" />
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
          strokeWidth="1.4"
          opacity="0.5"
          initial={reduce ? undefined : { opacity: 0 }}
          animate={{ opacity: 0.5 }}
          transition={{ duration: 1.2, delay: 0.5 }}
        />
      </g>

      {/* One wire per service label, from the knot to a bead next to the text */}
      <g className="hidden xl:block">
        {wires.map((w) => (
          <g key={w.key}>
            <Chrome d={w.d} grad={w.grad} w={4.6} delay={w.delay} reduce={reduce} url={url} />
            <Bead x={w.bx} y={w.by} delay={w.delay + 0.75} reduce={reduce} url={url} />
          </g>
        ))}
      </g>

      {/* Long ribbons into the free space around the knot */}
      <g className="hidden xl:block">
        {FLOW.map((r) => (
          <g key={r.key}>
            <Chrome d={r.d} grad={r.grad} w={r.w} delay={r.delay} reduce={reduce} glow url={url} />
            {r.bx !== undefined && r.by !== undefined && (r.key === 'flow-1' || r.key === 'flow-3') && (
              <Bead x={r.bx} y={r.by} delay={r.delay + 0.9} reduce={reduce} url={url} />
            )}
          </g>
        ))}
        <Sparkle x={846} y={56} s={0.9} delay={1.1} reduce={reduce} url={url} />
        <Sparkle x={668} y={572} s={0.75} delay={1.25} reduce={reduce} url={url} />
      </g>
    </svg>
  )
}
