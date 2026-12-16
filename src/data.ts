// Site constants and the portfolio contents downloaded from
// https://pietromel.myportfolio.com (see scripts/fetch-portfolio.mjs).
import portfolio from './portfolio.json'

export const SITE = {
  name: 'Pietro Melchionda',
  tagline: 'Portfolio',
  email: 'pietro.melchionda@proton.me',
  /** Public Web3Forms access key for the contact form (get it at web3forms.com). Empty = form off. */
  formKey: 'cbc37180-1c30-46a0-8a3f-c6a5c5486640',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/pietro.melchionda/' },
    { label: 'Vimeo', href: 'https://vimeo.com/pietromel' },
  ],
}

/** Menu entries: `id` picks the label from the language table in src/translations.ts. */
export type NavId = 'home' | 'work' | 'contact' | 'threeD' | 'graphicDesign'

export const NAV: { id: NavId; to: string }[] = [
  { id: 'work', to: '/work' },
  { id: 'contact', to: '/contact' },
]

export const MENU: { id: NavId; to: string }[] = [
  { id: 'home', to: '/' },
  { id: 'work', to: '/work' },
  { id: 'threeD', to: '/work?c=3D' },
  { id: 'graphicDesign', to: '/work?c=Graphic+Design' },
  { id: 'contact', to: '/contact' },
]

export type HoloKind = 'knot' | 'sphere' | 'cloud' | 'scissors' | 'star' | 'prism'

/** Decorative chrome objects from the template. Every photo comes from /media instead. */
export const IMAGES = {
  holoKnot: { src: '/images/holo/knot.webp', alt: '' },
  holoSphere: { src: '/images/holo/sphere.webp', alt: '' },
  holoCloud: { src: '/images/holo/cloud.webp', alt: '' },
  holoScissors: { src: '/images/holo/scissors.webp', alt: '' },
  holoStar: { src: '/images/holo/star.webp', alt: '' },
  holoPrism: { src: '/images/holo/prism.webp', alt: '' },
} as const satisfies Record<string, { src: string; alt: string }>

export type ImageItem = { src: string; width: number; height: number }
export type ImageMedia = ImageItem & { type: 'image' }
export type GalleryMedia = { type: 'gallery'; items: ImageItem[] }
export type VideoMedia = {
  type: 'video'
  src: string
  poster: string | null
  width: number
  height: number
  duration: number
  aspect?: number
  maxWidth?: number
}
export type TextMedia = { type: 'text'; text: string }
export type EmbedProvider = 'youtube' | 'vimeo' | 'instagram' | 'link' | 'other'
export type EmbedMedia = {
  type: 'embed'
  provider: EmbedProvider
  id?: string
  url: string
  embedUrl?: string
  poster?: string | null
  aspect?: number
  maxWidth?: number
  unavailable?: boolean
}
export type Media = ImageMedia | GalleryMedia | VideoMedia | TextMedia | EmbedMedia

export type Project = {
  slug: string
  title: string
  category: string
  year: number
  cover: string
  modules: Media[]
}

export const CATEGORIES: string[] = portfolio.categories
export const PROJECTS = portfolio.projects as unknown as Project[]

export const getProject = (slug?: string) => PROJECTS.find((p) => p.slug === slug)

/** Number of images and playable videos inside a project. */
export function projectStats(p: Project) {
  let images = 0
  let videos = 0
  for (const m of p.modules) {
    if (m.type === 'image') images++
    else if (m.type === 'gallery') images += m.items.length
    else if (m.type === 'video') videos++
  }
  return { images, videos }
}

/** Every photo inside a project (cover, images, gallery, video posters), without duplicates. */
export function projectImages(p: Project): string[] {
  const out: string[] = [p.cover]
  const add = (src?: string | null) => {
    if (src && !out.includes(src)) out.push(src)
  }
  for (const m of p.modules) {
    if (m.type === 'image') add(m.src)
    else if (m.type === 'gallery') m.items.forEach((it) => add(it.src))
    else if (m.type === 'video') add(m.poster)
    else if (m.type === 'embed') add(m.poster)
  }
  return out
}

