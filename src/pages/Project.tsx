import { ArrowLeft, ExternalLink, Play } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { ArrowLink, Badge, Reveal } from '../components/Bits'
import { buttonClass } from '../components/Button'
import { Card } from '../components/Card'
import { EditableImage, EditOverlay } from '../components/EditableImage'
import { Nav } from '../components/Nav'
import { PROJECTS, getProject, projectImages, projectStats, type EmbedMedia, type GalleryMedia, type ImageMedia, type Media, type VideoMedia } from '../data'
import { useT } from '../i18n'
import { focusPosition, useAdmin } from '../lib/admin'
import { useDocumentTitle } from '../lib/storage'
import { NotFound } from './NotFound'

const fmtDuration = (s: number) => {
  if (!s) return ''
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

const PROVIDER_LABEL: Record<string, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  instagram: 'Instagram',
}

function MediaImage({ m, slug, index }: { m: ImageMedia; slug: string; index: number }) {
  const ratio = m.width > 0 && m.height > 0 ? `${m.width} / ${m.height}` : '16 / 9'
  return (
    <Reveal>
      <figure className="relative overflow-hidden rounded-[var(--radius-card)] bg-soft" style={{ aspectRatio: ratio }}>
        <EditableImage
          idKey={`media:${slug}:${index}`}
          src={m.src}
          alt=""
          label="Immagine del progetto"
          ratio={ratio}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      </figure>
    </Reveal>
  )
}

function MediaGallery({ m, slug, index }: { m: GalleryMedia; slug: string; index: number }) {
  return (
    <div className="columns-1 gap-2 sm:columns-2 xl:columns-3">
      {m.items.map((it, j) => {
        const ratio = it.width > 0 && it.height > 0 ? `${it.width} / ${it.height}` : '4 / 3'
        return (
          <figure
            key={`${it.src}-${j}`}
            className="relative mb-2 break-inside-avoid overflow-hidden rounded-[var(--radius-card-sm)] bg-soft"
            style={{ aspectRatio: ratio }}
          >
            <EditableImage
              idKey={`media:${slug}:${index}:${j}`}
              src={it.src}
              alt=""
              label="Immagine della galleria"
              ratio={ratio}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
            />
          </figure>
        )
      })}
    </div>
  )
}

function MediaVideo({ m, slug, index }: { m: VideoMedia; slug: string; index: number }) {
  const t = useT()
  const ratio = m.width && m.height ? `${m.width} / ${m.height}` : '16 / 9'
  const posterKey = `video:${slug}:${index}:poster`
  const { overrides } = useAdmin()
  const edit = overrides[posterKey]
  const [started, setStarted] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  return (
    <Reveal>
      <Card className="mx-auto w-full p-2" style={m.maxWidth ? { maxWidth: m.maxWidth } : undefined}>
        <div className="relative overflow-hidden rounded-[calc(var(--radius-card)-8px)] bg-night">
          <video
            ref={videoRef}
            controls
            playsInline
            preload="metadata"
            poster={edit ? undefined : (m.poster ?? undefined)}
            onPlay={() => setStarted(true)}
            className="block w-full bg-night"
            style={{ aspectRatio: ratio }}
          >
            <source src={m.src} type="video/mp4" />
            {t.project.cannotPlay}
          </video>
          {edit && m.poster && !started && (
            <>
              <img
                src={edit.src}
                alt=""
                className="pointer-events-none absolute inset-0 size-full object-cover"
                style={{ objectPosition: focusPosition(edit.focus) }}
              />
              <button
                type="button"
                aria-label={t.project.playVideo}
                onClick={() => videoRef.current?.play()}
                className="round absolute top-1/2 left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-violet text-white shadow-[var(--shadow-violet)] transition-transform duration-[var(--duration-base)] hover:scale-105"
              >
                <Play className="ml-0.5 size-6 fill-current" aria-hidden />
              </button>
            </>
          )}
          <EditOverlay idKey={posterKey} src={m.poster ?? m.src} label="Poster del video" ratio={ratio} />
        </div>
        <div className="flex items-center justify-between gap-3 px-3 pt-3 pb-2">
          <p className="caps text-muted">{t.project.video}</p>
          {m.duration > 0 && <p className="caps text-muted tabular-nums">{fmtDuration(m.duration)}</p>}
        </div>
      </Card>
    </Reveal>
  )
}

function MediaEmbed({ m, slug, index }: { m: EmbedMedia; slug: string; index: number }) {
  const t = useT()
  const label = PROVIDER_LABEL[m.provider] ?? t.project.externalLink
  const host = (() => {
    try {
      return new URL(m.url).hostname.replace(/^www\./, '')
    } catch {
      return m.url
    }
  })()
  if (m.poster) {
    // m.aspect is the frame height as a percentage of its width (56.25 = 16:9).
    const ratio = `${100} / ${m.aspect || 56.25}`
    return (
      <Reveal>
        <Card className="p-2">
          <a
            href={m.url}
            target="_blank"
            rel="noreferrer"
            className="group relative block overflow-hidden rounded-[calc(var(--radius-card)-8px)] bg-night"
            style={{ aspectRatio: ratio }}
            aria-label={t.project.watchOn(label)}
          >
            <EditableImage
              idKey={`embed:${slug}:${index}:poster`}
              src={m.poster}
              alt=""
              label={`Poster ${label}`}
              ratio={ratio}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover transition-transform duration-[900ms] ease-[var(--ease-out-soft)] group-hov:scale-[1.03]"
            />
            <span className="round absolute top-1/2 left-1/2 z-10 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-violet text-white shadow-[var(--shadow-violet)] transition-transform duration-[var(--duration-base)] group-hov:scale-110">
              <Play className="ml-0.5 size-6 fill-current" aria-hidden />
            </span>
          </a>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 pb-2">
            <p className="caps text-muted">{t.project.watchOn(label)}</p>
            <Badge tone="outline">{t.project.onlineOnly}</Badge>
          </div>
        </Card>
      </Reveal>
    )
  }
  return (
    <Reveal>
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <p className="caps text-muted">{m.unavailable ? t.project.video : label}</p>
          <p className="mt-1 truncate text-[17px] font-medium tracking-[-0.02em]">{m.unavailable ? t.project.watchOnline : host}</p>
        </div>
        <a href={m.url} target="_blank" rel="noreferrer" className={buttonClass('outline', 'sm')}>
          {m.unavailable ? t.project.openOnline : t.project.openOn(label)}
          <ExternalLink className="size-4" aria-hidden />
        </a>
      </Card>
    </Reveal>
  )
}

function Module({ m, slug, index }: { m: Media; slug: string; index: number }) {
  if (m.type === 'image') return <MediaImage m={m} slug={slug} index={index} />
  if (m.type === 'gallery') return <MediaGallery m={m} slug={slug} index={index} />
  if (m.type === 'video') return <MediaVideo m={m} slug={slug} index={index} />
  if (m.type === 'embed') return <MediaEmbed m={m} slug={slug} index={index} />
  return (
    <Card className="p-6 sm:p-8">
      <p className="max-w-3xl whitespace-pre-line text-[17px] leading-relaxed text-ink-2">{m.text}</p>
    </Card>
  )
}

export function Project() {
  const { slug } = useParams()
  const t = useT()
  const index = PROJECTS.findIndex((p) => p.slug === slug)
  const project = getProject(slug)
  useDocumentTitle(project?.title ?? t.project.notFound)
  if (!project) return <NotFound title={t.project.notFound} body={t.project.notFoundBody} to="/work" action={t.project.allProjects} />
  const next = PROJECTS[(index + 1) % PROJECTS.length]
  const stats = projectStats(project)
  const categoryLabel = t.categories[project.category] ?? project.category

  return (
    <div className="grid gap-2 p-2">
      <section aria-labelledby="project-title" className="rounded-[var(--radius-card)] bg-card px-5 pt-3 pb-6 sm:px-8 sm:pb-8">
        <Nav />
        <Link to="/work" className="mt-8 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted hov:text-ink">
          <ArrowLeft className="size-4" aria-hidden />
          {t.project.allProjects}
        </Link>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="caps text-violet">{categoryLabel}</p>
            <h1 id="project-title" className="display mt-4 max-w-5xl text-[clamp(2.4rem,1rem+5vw,6rem)] leading-[0.9] text-balance">
              {project.title}
            </h1>
          </div>
          <dl className="grid grid-cols-3 gap-6 text-sm lg:grid-cols-1 lg:gap-3 lg:text-right">
            <div>
              <dt className="caps text-muted">{t.project.year}</dt>
              <dd className="mt-1 tabular-nums">{project.year || '—'}</dd>
            </div>
            <div>
              <dt className="caps text-muted">{t.project.category}</dt>
              <dd className="mt-1">{categoryLabel}</dd>
            </div>
            <div>
              <dt className="caps text-muted">{t.project.contents}</dt>
              <dd className="mt-1 flex flex-wrap gap-x-3 gap-y-1 lg:justify-end">
                {stats.images > 0 && <span>{t.project.images(stats.images)}</span>}
                {stats.videos > 0 && <span>{t.project.videos(stats.videos)}</span>}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {project.modules.map((m, i) => (
        <Module key={i} m={m} slug={project.slug} index={i} />
      ))}

      {next && next.slug !== project.slug && (
        <Link to={`/work/${next.slug}`} className="group grid gap-6 rounded-[var(--radius-card)] bg-card p-2 sm:grid-cols-[1fr_1.1fr] sm:items-center">
          <div className="order-2 p-4 sm:order-1 sm:p-6">
            <p className="caps text-muted">{t.project.next}</p>
            <p className="display mt-4 text-[clamp(2rem,1.3rem+2.4vw,4rem)] transition-colors group-hov:text-violet">{next.title}</p>
            <p className="mt-3 max-w-md text-muted">
              {t.categories[next.category] ?? next.category} · {next.year}
            </p>
          </div>
          <div className="order-1 overflow-hidden rounded-[calc(var(--radius-card)-8px)] bg-soft sm:order-2">
            <div className="relative aspect-[16/10] w-full">
              <EditableImage
                idKey={`cover:${next.slug}`}
                src={next.cover}
                alt=""
                label={`Copertina · ${next.title}`}
                ratio="16 / 10"
                choices={projectImages(next)}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full object-cover transition-transform duration-[900ms] ease-[var(--ease-out-soft)] group-hov:scale-[1.04]"
              />
            </div>
          </div>
        </Link>
      )}
      <Card className="flex items-center justify-end p-5 sm:p-6">
        <ArrowLink to="/contact">{t.project.getInTouch}</ArrowLink>
      </Card>
    </div>
  )
}
