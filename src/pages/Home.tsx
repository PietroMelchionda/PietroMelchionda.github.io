import { ArrowRight } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'

import { ArrowLink, Reveal, Stat, Title } from '../components/Bits'
import { buttonClass, ButtonLink } from '../components/Button'
import { Card } from '../components/Card'
import { Holo } from '../components/Holo'
import { Nav } from '../components/Nav'
import { ProjectCard } from '../components/ProjectCard'
import { CATEGORIES, PROJECTS, SITE, projectStats } from '../data'
import { useT } from '../i18n'
import { useDocumentTitle } from '../lib/storage'

const EASE = [0.22, 1, 0.36, 1] as const
const YEARS = 2026 - 2015 + 1
const HEADLINE = ['Pietro', 'Melchionda']

/** Fisher-Yates shuffle: a new order on every page load. */
function shuffle<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function Hero() {
  const t = useT()
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden rounded-[var(--radius-card)] bg-card px-5 pt-3 pb-6 sm:px-8 lg:pb-9">
      <Nav />
      <div className="relative flex flex-1 flex-col lg:grid lg:h-[clamp(460px,calc(100svh-420px),660px)] lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr_auto_auto] lg:gap-y-[clamp(0.9rem,2.2svh,1.6rem)]">
        {/* The chrome knot */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 1.4, ease: EASE }}
          className="order-3 mx-auto -my-4 w-[min(92vw,480px)] lg:absolute lg:top-0 lg:left-[13%] lg:m-0 lg:w-[min(39vw,calc((100svh-420px)*0.85),520px)]"
        >
          <Holo kind="knot" motion priority />
        </motion.div>

        {/* Captions, left */}
        <p className="caps relative z-10 order-2 mt-10 max-w-[13rem] lg:absolute lg:top-[40%] lg:left-0 lg:mt-0 lg:max-w-[10rem]">{t.home.captionTop}</p>
        <p className="caps relative z-10 order-5 mt-8 max-w-[15rem] self-end text-right lg:col-start-1 lg:row-start-4 lg:mt-0 lg:ml-[11%] lg:self-end lg:text-left">
          {t.home.captionBottom}
        </p>

        {/* Right side: stats on top, then name, then get in touch */}
        <div className="relative z-10 order-1 mt-8 flex flex-col items-end gap-5 sm:mt-10 lg:contents">
          <div className="grid w-full grid-cols-3 gap-4 lg:relative lg:z-10 lg:col-start-2 lg:row-start-1 lg:flex lg:w-auto lg:justify-self-end lg:self-start lg:gap-[clamp(1.5rem,0.5rem+1.6vw,2.75rem)]">
            <Stat value={PROJECTS.length} label={t.home.stats.projects} plus={false} />
            <Stat value={CATEGORIES.length} label={t.home.stats.categories} plus={false} />
            <Stat value={YEARS} label={t.home.stats.years} plus={false} />
          </div>
          <h1
            id="hero-title"
            className="display relative z-10 mt-5 text-right text-[clamp(2.9rem,13.5vw,5.6rem)] sm:text-[clamp(3.6rem,11.4vw,7.4rem)] lg:col-start-2 lg:row-start-3 lg:mt-0 lg:self-end lg:justify-self-end lg:text-[min(8vw,13.5svh,8.4rem)]"
          >
            {HEADLINE.map((line, i) => (
              <span key={line} className="block overflow-hidden pr-[0.08em] pb-[0.04em]">
                <motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1.1, delay: 0.15 + i * 0.12, ease: EASE }}>
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.55, ease: EASE }}
            className="relative z-10 lg:col-start-2 lg:row-start-4 lg:justify-self-end"
          >
            <ArrowLink to="/contact">{t.home.reachOut}</ArrowLink>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

function SelectedWork() {
  const [featured] = useState(() => shuffle(PROJECTS).slice(0, 6))
  const t = useT()
  return (
    <section aria-labelledby="work-title" className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 pt-2 sm:px-2">
        <h2 id="work-title" className="caps text-muted">
          {t.home.selectedWork}
        </h2>
        <ArrowLink to="/work" size="sm">
          {t.home.allProjects}
        </ArrowLink>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {featured.map((p, i) => (
          <Reveal key={p.slug} delay={(i % 3) * 0.05}>
            <ProjectCard project={p} className="h-full" />
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function Cta() {
  const t = useT()
  return (
    <section aria-label={t.home.nextSteps} className="grid gap-2 lg:grid-cols-2">
      <Card className="flex flex-col justify-between gap-8 p-6 sm:p-8">
        <div>
          <Title lines={t.home.ctaProjects.title} align="left" />
          <p className="mt-4 max-w-md text-muted">{t.home.ctaProjects.body}</p>
        </div>
        <div>
          <ButtonLink to="/work" variant="solid" size="lg" iconRight={<ArrowRight className="size-5" />}>
            {t.home.ctaProjects.action}
          </ButtonLink>
        </div>
      </Card>
      <Card tone="violet" className="flex flex-col justify-between gap-8 p-6 sm:p-8">
        <div>
          <Title lines={t.home.ctaContact.title} align="left" />
          <p className="mt-4 max-w-md text-white/85">{t.home.ctaContact.body}</p>
        </div>
        <div>
          <a href={`mailto:${SITE.email}`} className={buttonClass('light', 'lg', 'bg-white text-ink')}>
            {t.home.ctaContact.action}
            <ArrowRight className="size-5" aria-hidden />
          </a>
        </div>
      </Card>
    </section>
  )
}

export function Home() {
  useDocumentTitle()
  const t = useT()
  const videos = PROJECTS.reduce((n, p) => n + projectStats(p).videos, 0)
  return (
    <div className="grid gap-2 p-2">
      <Hero />
      <Cta />
      <SelectedWork />
      <span className="sr-only">{t.home.srProjects(PROJECTS.length, videos)}</span>
    </div>
  )
}
