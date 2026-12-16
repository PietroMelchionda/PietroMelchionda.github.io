import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'

import type { Project } from '../data'
import { projectImages, projectStats } from '../data'
import { useT } from '../i18n'
import { cx } from '../lib/cx'
import { Badge } from './Bits'
import { EditableImage } from './EditableImage'

/** A project tile: cover photo, category, year and title. */
export function ProjectCard({ project, size = 'md', className, force }: { project: Project; size?: 'md' | 'lg'; className?: string; force?: string }) {
  const stats = projectStats(project)
  const t = useT()
  const ratio = size === 'lg' ? '16 / 10' : '4 / 3'
  return (
    <Link
      to={`/work/${project.slug}`}
      data-force={force}
      className={cx('group flex flex-col rounded-[var(--radius-card)] bg-card p-2 pb-5 transition-shadow duration-[var(--duration-base)] hov:shadow-[var(--shadow-card)]', className)}
    >
      <div className="relative overflow-hidden rounded-[calc(var(--radius-card)-8px)] bg-soft">
        <div className={cx('relative w-full', size === 'lg' ? 'aspect-[16/10]' : 'aspect-[4/3]')}>
          <EditableImage
            idKey={`cover:${project.slug}`}
            src={project.cover}
            alt=""
            label={`Copertina · ${project.title}`}
            ratio={ratio}
            choices={projectImages(project)}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover transition-transform duration-[900ms] ease-[var(--ease-out-soft)] group-hov:scale-[1.04]"
          />
        </div>
        <span className="round absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-white text-ink opacity-0 transition-[opacity,transform,background-color,color] duration-[var(--duration-base)] group-hov:opacity-100 group-hov:bg-violet group-hov:text-white">
          <ArrowUpRight className="size-5" strokeWidth={1.6} aria-hidden />
        </span>
      </div>
      <div className="flex flex-1 flex-col px-3 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="caps text-muted">{t.categories[project.category] ?? project.category}</p>
          <p className="caps text-muted tabular-nums">{project.year}</p>
        </div>
        <h3
          className={cx(
            'mt-2 leading-[1.1] font-medium tracking-[-0.03em] text-balance transition-colors group-hov:text-violet',
            size === 'lg' ? 'text-[clamp(1.4rem,1.1rem+0.8vw,1.9rem)]' : 'text-xl',
          )}
        >
          {project.title}
        </h3>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {stats.images > 0 && <Badge tone="neutral">{t.project.images(stats.images)}</Badge>}
          {stats.videos > 0 && <Badge tone="violet">{t.project.videos(stats.videos)}</Badge>}
        </div>
      </div>
    </Link>
  )
}
