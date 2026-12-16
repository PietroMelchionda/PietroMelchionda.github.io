import { ImageUp } from 'lucide-react'
import type { ImgHTMLAttributes } from 'react'

import { focusPosition, useAdmin } from '../lib/admin'
import { cx } from '../lib/cx'

type EditableImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  idKey: string
  src: string
  label: string
  ratio: string
  /** Other photos of the same project: the editor offers them with arrows instead of an upload. */
  choices?: string[]
}

/**
 * A content image that can be replaced in admin mode. The image element keeps
 * its frame classes; a full-size "Cambia" button appears over it only while
 * admin mode is on. Replacement files fill the same frame with object-cover.
 */
export function EditableImage({ idKey, src, label, ratio, choices, style, ...rest }: EditableImageProps) {
  const { isAdmin, overrides } = useAdmin()
  const edit = overrides[idKey]
  return (
    <>
      <img
        src={edit?.src ?? src}
        {...rest}
        style={edit ? { objectPosition: focusPosition(edit.focus), ...style } : style}
      />
      {isAdmin && <EditOverlay idKey={idKey} src={src} label={label} ratio={ratio} choices={choices} />}
    </>
  )
}

/** The clickable overlay shown on any content image or video poster in admin mode. */
export function EditOverlay({
  idKey,
  src,
  label,
  ratio,
  choices,
  className,
}: {
  idKey: string
  src: string
  label: string
  ratio: string
  choices?: string[]
  className?: string
}) {
  const { isAdmin, openEditor } = useAdmin()
  if (!isAdmin) return null
  return (
    <button
      type="button"
      aria-label={`Cambia immagine: ${label}`}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        openEditor({ key: idKey, src, label, ratio, choices })
      }}
      className={cx(
        'group/edit absolute inset-0 z-20 flex cursor-pointer items-start justify-start rounded-[inherit] outline-2 -outline-offset-2 outline-violet transition-colors hov:bg-violet/15',
        className,
      )}
    >
      <span className="round m-2 inline-flex items-center gap-1 rounded-full bg-violet px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white uppercase shadow-[var(--shadow-violet)]">
        <ImageUp className="size-3.5" aria-hidden />
        Cambia
      </span>
    </button>
  )
}
