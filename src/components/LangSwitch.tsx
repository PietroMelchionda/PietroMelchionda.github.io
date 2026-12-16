import { useI18n, type Lang } from '../i18n'
import { cx } from '../lib/cx'

const OPTIONS: { code: Lang; nameKey: 'english' | 'spanish' }[] = [
  { code: 'en', nameKey: 'english' },
  { code: 'es', nameKey: 'spanish' },
]

/** Two-button pill: EN | ES. The choice is saved in the browser. */
export function LangSwitch({ tone = 'white', className }: { tone?: 'white' | 'night'; className?: string }) {
  const { lang, setLang, t } = useI18n()
  const light = tone === 'night'
  return (
    <div
      role="group"
      aria-label={t.nav.label}
      className={cx(
        'round flex shrink-0 items-center gap-0.5 rounded-full border p-0.5',
        light ? 'border-white/25' : 'border-line-strong bg-card',
        className,
      )}
    >
      {OPTIONS.map((o) => {
        const active = lang === o.code
        return (
          <button
            key={o.code}
            type="button"
            onClick={() => setLang(o.code)}
            aria-pressed={active}
            aria-label={t.nav[o.nameKey]}
            title={t.nav[o.nameKey]}
            className={cx(
              'round inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[12px] font-semibold tracking-[0.04em] uppercase transition-colors duration-[var(--duration-fast)]',
              active
                ? light
                  ? 'bg-white text-ink'
                  : 'bg-ink text-white'
                : light
                  ? 'text-white/75 hov:text-white'
                  : 'text-muted hov:text-ink',
            )}
          >
            {o.code}
          </button>
        )
      })}
    </div>
  )
}
