// Site constants and the portfolio contents downloaded from
// https://pietromel.myportfolio.com (see scripts/fetch-portfolio.mjs).
import portfolio from './portfolio.json'

export const SITE = {
  name: 'Pietro Melchionda',
  tagline: 'Portfolio',
  email: 'pietro.melchionda@proton.me',
  /** Public Web3Forms access key for the contact form (get it at web3forms.com). Empty = form off. */
  formKey: 'cbc37180-1c30-46a0-8a3f-c6a5c5486640',
  /** Month and year shown as the last portfolio update on the Work page. */
  updated: 'March 2026',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/pietro.melchionda/' },
    { label: 'Vimeo', href: 'https://vimeo.com/pietromel' },
  ],
}

export const NAV = [
  { label: 'Work', to: '/work' },
  { label: 'Contact', to: '/contact' },
]

export const MENU = [
  { label: 'Home', to: '/' },
  { label: 'Work', to: '/work' },
  { label: '3D', to: '/work?c=3D' },
  { label: 'Graphic Design', to: '/work?c=Graphic+Design' },
  { label: 'Contact', to: '/contact' },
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

export const CATEGORY_META: Record<string, { art: HoloKind; blurb: string }> = {
  Projects: { art: 'star', blurb: 'Video, VFX and mixed-media projects.' },
  '3D': { art: 'sphere', blurb: '3D animation, product design, VR / 360° and stills.' },
  'Graphic Design': { art: 'cloud', blurb: 'Logos, flyers, social media and art catalogs.' },
}

export const HOME = {
  captionTop: 'Pietro Melchionda — Visual Artist & Motion Designer',
  captionBottom: '3D animation, video editing, VFX, graphic design, photography and digital art',
  headline: ['Pietro', 'Melchionda'],
  reachOut: 'Get in touch',
  ctaProjects: { title: ['Explore', 'all projects'], body: 'Browse every project, filter by category or search by name.' },
  ctaContact: { title: ['Have a project', 'in mind?'], body: 'Write an email for collaborations, commissions or questions.', action: 'Send an email' },
}

export const ABOUT_QUOTE = {
  text: 'Growing up in contact with computers, he cultivated a passion for computer science and its languages from a very young age. At the age of 12, trying to understand the origin of many amazing images found on the web, he discovered the existence of Photoshop: the program will become an inseparable companion and will open the doors of digital graphics to him. He completed his studies in Advertising Graphic Design while working as a graphic designer in a small studio in the town. After graduation he chose to shift his interest to art: he studied New Technologies for Art at the Academy of Fine Arts in Venice, discovering in the meantime the sculpture and painting, from which he is fascinated. He has participated in some exhibitions in Venice and in the province of Verona, alternating his artistic activity with that of the graphic designer.',
  name: 'Marco Dolfin',
  role: 'Art critic — 2018',
}
