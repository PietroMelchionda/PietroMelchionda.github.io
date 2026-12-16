import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { DICTS, type Dict, type Lang } from './translations'

export type { Dict, Lang }

const STORAGE_KEY = 'pm-lang'

function storedLang(): Lang | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'en' || value === 'es' ? value : null
  } catch {
    return null
  }
}

/** Spanish when the visitor's browser asks for Spanish (for example in Spain), otherwise English. */
function detectLang(): Lang {
  const saved = storedLang()
  if (saved) return saved
  if (typeof navigator !== 'undefined') {
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]
    if (list.some((l) => typeof l === 'string' && l.toLowerCase().startsWith('es'))) return 'es'
  }
  return 'en'
}

type I18nValue = { lang: Lang; setLang: (lang: Lang) => void; t: Dict }

const I18nContext = createContext<I18nValue | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => detectLang())

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Private mode: the choice lasts for this visit.
    }
  }, [])

  const value = useMemo<I18nValue>(() => ({ lang, setLang, t: DICTS[lang] }), [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside LangProvider')
  return ctx
}

export const useT = () => useI18n().t
