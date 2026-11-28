export const APP_NAME = 'TwoMin'
export const APP_TAGLINE = 'A real portfolio page, in two minutes.'

export const TEMPLATE_OPTIONS = [
  { id: 'editorial', name: 'Editorial', note: 'Serif, warm, magazine-like' },
  { id: 'grid', name: 'Grid', note: 'Bold cards and colour blocks' },
  { id: 'minimal', name: 'Minimal', note: 'Hairlines and quiet type' },
  { id: 'brutalist', name: 'Brutalist', note: 'Hard borders, loud colour, maximal type' },
  { id: 'poster', name: 'Poster', note: 'Black canvas, oversized display type' },
] as const

export const FONT_OPTIONS = [
  { id: 'serif', name: 'Fraunces', note: 'Editorial serif' },
  { id: 'sans', name: 'Inter', note: 'Neutral sans' },
  { id: 'mono', name: 'IBM Plex Mono', note: 'Technical' },
] as const

export const SECTION_LABELS = [
  { key: 'about', label: 'About' },
  { key: 'skills', label: 'Skills' },
  { key: 'projects', label: 'Projects' },
  { key: 'experience', label: 'Experience' },
  { key: 'contact', label: 'Contact' },
] as const
