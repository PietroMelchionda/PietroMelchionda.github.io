import { Link } from 'react-router'

import { MENU, SITE } from '../data'
import { useI18n } from '../i18n'
import { useAdmin } from '../lib/admin'
import { Logo } from './Bits'
import { Card } from './Card'

export function Footer() {
  const { isAdmin, isLocal, setAdmin } = useAdmin()
  const { t } = useI18n()
  return (
    <footer className="px-2 pb-2">
      <Card tone="night" className="px-5 pt-10 pb-6 sm:px-8 sm:pt-14">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div className="max-w-md">
            <p className="caps text-night-muted">Portfolio</p>
            <p className="display mt-3 text-[clamp(1.8rem,1.4rem+1.2vw,2.6rem)] leading-[0.95]">Pietro Melchionda</p>
            <p className="mt-3 text-night-muted">{t.footer.tagline}</p>
          </div>
          <nav aria-label={t.footer.aria}>
            <p className="caps mb-3 text-night-muted">{t.footer.explore}</p>
            <ul className="grid grid-cols-2 gap-x-6">
              {MENU.map((m) => (
                <li key={m.to}>
                  <Link to={m.to} className="inline-flex min-h-10 items-center text-white transition-colors hov:text-violet-light">
                    {t.nav[m.id]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="caps mb-3 text-night-muted">{t.footer.contact}</p>
            <a href={`mailto:${SITE.email}`} className="inline-flex min-h-10 items-center break-all text-white hov:text-violet-light">
              {SITE.email}
            </a>
            <ul className="flex flex-wrap gap-x-4">
              {SITE.socials.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center text-white hov:text-violet-light">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/12 pt-5 text-sm text-night-muted sm:flex-row sm:items-center">
          <span className="flex items-center gap-2">
            <Logo light className="[&_svg]:size-6" />© {new Date().getFullYear()} {SITE.name}
          </span>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            {isLocal && (
              <button
                type="button"
                onClick={() => setAdmin(!isAdmin)}
                className="inline-flex min-h-10 items-center text-white/75 transition-colors hov:text-violet-light"
              >
                {isAdmin ? 'Esci da modifica' : 'Admin'}
              </button>
            )}
            <a href="#top" className="inline-flex min-h-10 items-center text-white hov:text-violet-light">
              {t.footer.backToTop}
            </a>
          </div>
        </div>
      </Card>
    </footer>
  )
}
