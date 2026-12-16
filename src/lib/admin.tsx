import { ChevronLeft, ChevronRight, ImageUp, Pencil, RotateCcw, Upload } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { Chip } from '../components/Bits'
import { Button } from '../components/Button'
import { Modal, useToast } from '../components/Overlay'

export type ImageFocus = 'center' | 'top' | 'bottom'
export type ImageEdit = { src: string; focus: ImageFocus; updatedAt?: string }
export type EditorTarget = { key: string; src: string; label: string; ratio: string; choices?: string[] }

/** Admin tools are left out of the public build (`bun run build:public`). */
const ADMIN_ENABLED = import.meta.env.VITE_ADMIN !== '0'
const ADMIN_KEY = 'pm-admin-mode'
const MAX_BYTES = 30 * 1024 * 1024
const FOCUS_OPTIONS: { value: ImageFocus; label: string }[] = [
  { value: 'top', label: 'Alto' },
  { value: 'center', label: 'Centro' },
  { value: 'bottom', label: 'Basso' },
]
const ACCEPTED: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
}

/** CSS object-position for the chosen crop focus. */
export const focusPosition = (focus: ImageFocus) => (focus === 'top' ? 'center top' : focus === 'bottom' ? 'center bottom' : 'center')

/** Source without the cache-busting query. */
const baseSrc = (src: string) => src.split('?')[0]

export function isLocalHost() {
  if (typeof window === 'undefined') return false
  return ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
}

function extensionFor(file: File) {
  const fromName = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (fromName in ACCEPTED) return fromName
  return Object.entries(ACCEPTED).find(([, mime]) => mime === file.type)?.[0] ?? ''
}

function ratioNumber(ratio: string) {
  const [w, h] = ratio.split('/').map((n) => Number.parseFloat(n))
  if (!Number.isFinite(w) || !Number.isFinite(h) || h <= 0) return 1
  return w / h
}

type AdminValue = {
  isLocal: boolean
  isAdmin: boolean
  setAdmin: (on: boolean) => void
  overrides: Record<string, ImageEdit>
  openEditor: (target: EditorTarget) => void
  saveImage: (key: string, file: File, focus: ImageFocus) => Promise<void>
  pickImage: (key: string, src: string, focus: ImageFocus) => Promise<void>
  restoreImage: (key: string) => Promise<void>
  resolve: (key: string, original: string) => string
}

const AdminContext = createContext<AdminValue | null>(null)

export function useAdmin() {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider')
  return ctx
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [ready, setReady] = useState(false)
  const [overrides, setOverrides] = useState<Record<string, ImageEdit>>({})
  const [isAdmin, setIsAdmin] = useState(() => {
    if (!isLocalHost() || !ADMIN_ENABLED) return false
    try {
      return sessionStorage.getItem(ADMIN_KEY) === '1'
    } catch {
      return false
    }
  })
  const [target, setTarget] = useState<EditorTarget | null>(null)
  const isLocal = isLocalHost() && ADMIN_ENABLED

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const res = await fetch('/edits.json', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          if (alive && data && typeof data === 'object' && data.images && typeof data.images === 'object') {
            setOverrides(data.images)
          }
        }
      } catch {
        // No edits file yet: show the original photos.
      }
      if (alive) setReady(true)
    })()
    return () => {
      alive = false
    }
  }, [])

  const setAdmin = useCallback(
    (on: boolean) => {
      if (on && !isLocal) return
      setIsAdmin(on)
      if (!on) setTarget(null)
      try {
        sessionStorage.setItem(ADMIN_KEY, on ? '1' : '0')
      } catch {
        // Private mode: the mode still works for this tab.
      }
      if (!on) toast('Modalità modifica chiusa.')
    },
    [isLocal, toast],
  )

  const openEditor = useCallback((next: EditorTarget) => setTarget(next), [])

  const saveImage = useCallback(async (key: string, file: File, focus: ImageFocus) => {
    const ext = extensionFor(file)
    if (!ext) throw new Error('Formato non supportato. Usa JPG, PNG, WebP, AVIF o GIF.')
    const res = await fetch(`/api/admin/image?key=${encodeURIComponent(key)}&ext=${ext}&focus=${focus}`, {
      method: 'POST',
      headers: { 'Content-Type': file.type || ACCEPTED[ext] },
      body: file,
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Salvataggio non riuscito. Controlla che il server locale sia attivo.')
    }
    setOverrides(data.images ?? {})
  }, [])

  const pickImage = useCallback(async (key: string, src: string, focus: ImageFocus) => {
    const res = await fetch(`/api/admin/image?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ src, focus }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Salvataggio non riuscito. Controlla che il server locale sia attivo.')
    }
    setOverrides(data.images ?? {})
  }, [])

  const restoreImage = useCallback(async (key: string) => {
    const res = await fetch(`/api/admin/image?key=${encodeURIComponent(key)}`, { method: 'DELETE' })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Ripristino non riuscito. Controlla che il server locale sia attivo.')
    }
    setOverrides(data.images ?? {})
  }, [])

  const resolve = useCallback((key: string, original: string) => overrides[key]?.src ?? original, [overrides])

  const value = useMemo<AdminValue>(
    () => ({ isLocal, isAdmin, setAdmin, overrides, openEditor, saveImage, pickImage, restoreImage, resolve }),
    [isLocal, isAdmin, setAdmin, overrides, openEditor, saveImage, pickImage, restoreImage, resolve],
  )

  if (!ready) return null

  return (
    <AdminContext.Provider value={value}>
      {children}
      {isAdmin && isLocal && <AdminBar onExit={() => setAdmin(false)} />}
      {target && <ImageEditor key={target.key} target={target} onClose={() => setTarget(null)} />}
    </AdminContext.Provider>
  )
}

function AdminBar({ onExit }: { onExit: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex justify-center px-4">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full bg-ink px-4 py-2 text-sm text-white shadow-[var(--shadow-float)]">
        <Pencil className="size-3.5 shrink-0 text-violet-light" aria-hidden />
        <span className="font-medium">Modalità modifica attiva</span>
        <span className="text-white/40" aria-hidden>
          ·
        </span>
        <button
          type="button"
          onClick={onExit}
          className="round min-h-8 rounded-full px-3 font-medium text-violet-light underline-offset-2 transition-colors hov:bg-white/10 hov:underline"
        >
          Esci
        </button>
      </div>
    </div>
  )
}

function ImageEditor({ target, onClose }: { target: EditorTarget; onClose: () => void }) {
  const { overrides, saveImage, pickImage, restoreImage } = useAdmin()
  const toast = useToast()
  const edit = overrides[target.key]
  const choices = target.choices && target.choices.length > 0 ? target.choices : null
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [focus, setFocus] = useState<ImageFocus>(edit?.focus ?? 'center')
  const [saving, setSaving] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const [pickIndex, setPickIndex] = useState(() => {
    if (!choices) return 0
    const want = baseSrc(edit?.src ?? target.src)
    const found = choices.findIndex((c) => baseSrc(c) === want)
    return found >= 0 ? found : 0
  })

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const currentSrc = edit?.src ?? target.src
  const selectedSrc = choices ? (choices[pickIndex] ?? choices[0]) : ''
  const previewSrc = choices ? selectedSrc : previewUrl || currentSrc
  const previewWidth = `min(100%, calc(40svh * ${ratioNumber(target.ratio)}))`
  const isOriginalPick = choices ? baseSrc(selectedSrc) === baseSrc(target.src) : false

  const step = (dir: number) => {
    if (!choices) return
    setPickIndex((i) => (i + dir + choices.length) % choices.length)
    setError('')
  }

  const onFile = (next: File | undefined) => {
    if (!next) return
    if (!extensionFor(next)) {
      setError('Formato non supportato. Usa JPG, PNG, WebP, AVIF o GIF.')
      return
    }
    if (next.size > MAX_BYTES) {
      setError('L’immagine supera il limite di 30 MB.')
      return
    }
    setError('')
    setFile(next)
  }

  const onSave = async () => {
    setSaving(true)
    setError('')
    try {
      if (choices) {
        if (isOriginalPick) {
          if (edit) {
            await restoreImage(target.key)
            toast('Immagine originale ripristinata.')
          }
          onClose()
          return
        }
        await pickImage(target.key, selectedSrc, focus)
        toast('Immagine aggiornata.')
        onClose()
        return
      }
      if (!file) return
      await saveImage(target.key, file, focus)
      toast('Immagine aggiornata.')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Salvataggio non riuscito.')
    } finally {
      setSaving(false)
    }
  }

  const onRestore = async () => {
    setRestoring(true)
    setError('')
    try {
      await restoreImage(target.key)
      toast('Immagine originale ripristinata.')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ripristino non riuscito.')
    } finally {
      setRestoring(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={choices ? 'Scegli immagine' : 'Sostituisci immagine'} description={target.label}>
      <div className="grid gap-5">
        <div className="flex justify-center rounded-[var(--radius-card-sm)] bg-soft p-3">
          <div className="relative overflow-hidden rounded-[12px] bg-card shadow-[var(--shadow-card)]" style={{ aspectRatio: target.ratio, width: previewWidth }}>
            <img src={previewSrc} alt="" className="absolute inset-0 size-full object-cover" style={{ objectPosition: focusPosition(focus) }} />
          </div>
        </div>
        <p className="text-[14px] leading-relaxed text-muted">
          {choices
            ? 'Scegli con le frecce tra le foto di questo progetto. Il riquadro resta della stessa misura e proporzione.'
            : 'Il riquadro resta della stessa misura e proporzione. La nuova foto viene ritagliata per riempirlo, senza deformarsi.'}
        </p>
        {choices ? (
          <div>
            <p className="caps mb-2 text-muted">Immagini del progetto</p>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                aria-label="Immagine precedente"
                onClick={() => step(-1)}
                className="round grid size-11 shrink-0 place-items-center rounded-full border border-line-strong bg-card text-ink transition-colors hov:border-ink"
              >
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <p className="text-center text-sm text-muted tabular-nums" aria-live="polite">
                <span className="block font-medium text-ink">
                  {pickIndex + 1} di {choices.length}
                </span>
                {isOriginalPick ? 'Immagine originale' : 'Altra immagine del progetto'}
              </p>
              <button
                type="button"
                aria-label="Immagine successiva"
                onClick={() => step(1)}
                className="round grid size-11 shrink-0 place-items-center rounded-full border border-line-strong bg-card text-ink transition-colors hov:border-ink"
              >
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        ) : (
        <div>
          <p className="caps mb-2 text-muted">Nuova immagine</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            className="hidden"
            onChange={(e) => {
              onFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" icon={<Upload className="size-4" aria-hidden />} onClick={() => inputRef.current?.click()}>
              Scegli file
            </Button>
            <span className="min-w-0 truncate text-sm text-muted">
              {file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : 'JPG, PNG, WebP, AVIF o GIF · max 30 MB'}
            </span>
          </div>
        </div>
        )}
        <div>
          <p className="caps mb-2 text-muted">Inquadratura</p>
          <div role="group" aria-label="Punto focale" className="flex flex-wrap gap-2">
            {FOCUS_OPTIONS.map((o) => (
              <Chip key={o.value} selected={focus === o.value} onClick={() => setFocus(o.value)}>
                {o.label}
              </Chip>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-muted">Sceglie quale parte della foto resta in vista se il taglio la riduce.</p>
        </div>
        {error && (
          <p role="alert" className="rounded-[var(--radius-xs)] bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {edit && (
              <Button variant="ghost" size="sm" loading={restoring} disabled={saving} icon={<RotateCcw className="size-4" aria-hidden />} onClick={onRestore}>
                Ripristina originale
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={saving || restoring}>
              Annulla
            </Button>
            <Button variant="violet" size="sm" loading={saving} disabled={choices ? restoring || (!edit && isOriginalPick) : !file || restoring} icon={<ImageUp className="size-4" aria-hidden />} onClick={onSave}>
              Salva
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
