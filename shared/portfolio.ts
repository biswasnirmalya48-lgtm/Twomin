export type TemplateId = 'editorial' | 'grid' | 'minimal' | 'brutalist' | 'poster'
export type FontId = 'serif' | 'sans' | 'mono'
export type Density = 'comfortable' | 'compact'

export type Project = {
  name: string
  summary: string
  stack: string[]
  link?: string
}

export type Experience = {
  role: string
  org: string
  period: string
  detail?: string
}

export type SkillGroup = {
  group: string
  items: string[]
}

export type Contact = {
  email?: string
  github?: string
  linkedin?: string
  website?: string
}

export type Portfolio = {
  handle: string
  template: TemplateId
  theme: { accent: string; font: FontId; density: Density }
  sections: {
    about: boolean
    skills: boolean
    projects: boolean
    experience: boolean
    contact: boolean
  }
  name: string
  headline: string
  location?: string
  bio: string
  skills: SkillGroup[]
  projects: Project[]
  experience: Experience[]
  contact: Contact
}

export const TEMPLATE_IDS: TemplateId[] = ['editorial', 'grid', 'minimal', 'brutalist', 'poster']
export const FONT_IDS: FontId[] = ['serif', 'sans', 'mono']
export const ACCENTS = ['#B4472D', '#1F4E5F', '#2C3E70', '#5B3A78', '#2E5A52', '#7A5320', '#14110E']

export const RESERVED_HANDLES = new Set([
  'api',
  'app',
  'auth',
  'p',
  'build',
  'edit',
  'admin',
  'www',
  'about',
  'signin',
  'signout',
  'assets',
])

const str = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

function optionalUrl(value: unknown): string | undefined {
  const raw = str(value, 300)
  if (!raw) return undefined
  if (/^(https?:\/\/|mailto:)/i.test(raw)) return raw
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(raw)) return `mailto:${raw}`
  return `https://${raw}`
}

export function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 26)
  return base || 'portfolio'
}

export function isValidHandle(value: string): boolean {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])$/.test(value)) return false
  return !RESERVED_HANDLES.has(value)
}

export function normalizePortfolio(input: unknown): Portfolio {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const theme = (raw.theme && typeof raw.theme === 'object' ? raw.theme : {}) as Record<string, unknown>
  const sections = (
    raw.sections && typeof raw.sections === 'object' ? raw.sections : {}
  ) as Record<string, unknown>
  const contact = (
    raw.contact && typeof raw.contact === 'object' ? raw.contact : {}
  ) as Record<string, unknown>

  const accent = str(theme.accent, 7)
  const font = str(theme.font, 5)
  const density = str(theme.density, 12)
  const template = str(raw.template, 12)
  const handle = str(raw.handle, 30)

  const skills: SkillGroup[] = list(raw.skills)
    .map((entry) => {
      const row = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
      const items = list(row.items).map((item) => str(item, 200)).filter(Boolean)
      return { group: str(row.group, 40), items }
    })
    .filter((group) => group.group && group.items.length > 0)

  const projects: Project[] = list(raw.projects)
    .map((entry) => {
      const row = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
      return {
        name: str(row.name, 200),
        summary: str(row.summary, 2000),
        stack: list(row.stack).map((item) => str(item, 100)).filter(Boolean),
        link: optionalUrl(row.link),
      }
    })
    .filter((project) => project.name)

  const experience: Experience[] = list(raw.experience)
    .map((entry) => {
      const row = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
      return {
        role: str(row.role, 200),
        org: str(row.org, 200),
        period: str(row.period, 100),
        detail: str(row.detail, 2000) || undefined,
      }
    })
    .filter((item) => item.role || item.org)

  return {
    handle: isValidHandle(handle) ? handle : slugify(str(raw.name, 200)),
    template: (TEMPLATE_IDS as string[]).includes(template) ? (template as TemplateId) : 'editorial',
    theme: {
      accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : ACCENTS[0],
      font: (FONT_IDS as string[]).includes(font) ? (font as FontId) : 'serif',
      density: density === 'compact' ? 'compact' : 'comfortable',
    },
    sections: {
      about: bool(sections.about, true),
      skills: bool(sections.skills, true),
      projects: bool(sections.projects, true),
      experience: bool(sections.experience, true),
      contact: bool(sections.contact, true),
    },
    name: str(raw.name, 120) || 'Your name',
    headline: str(raw.headline, 200),
    location: str(raw.location, 200) || undefined,
    bio: str(raw.bio, 8000),
    skills,
    projects,
    experience,
    contact: {
      email: str(contact.email, 320) || undefined,
      github: optionalUrl(contact.github),
      linkedin: optionalUrl(contact.linkedin),
      website: optionalUrl(contact.website),
    },
  }
}

export function emptyPortfolio(name: string, handle: string): Portfolio {
  return {
    handle,
    template: 'editorial',
    theme: { accent: ACCENTS[0], font: 'serif', density: 'comfortable' },
    sections: { about: true, skills: true, projects: true, experience: true, contact: true },
    name,
    headline: '',
    location: '',
    bio: '',
    skills: [],
    projects: [],
    experience: [],
    contact: {},
  }
}

export type ScoreCheck = {
  id: string
  label: string
  ok: boolean
  points: number
  tip: string
}

export type ScoreResult = {
  score: number
  checks: ScoreCheck[]
}

const MEASURABLE = /\b\d+\s*(%|x|k|users|people|clients|hours|days|weeks|projects|downloads|views|followers)\b|\d/i

export function scorePortfolio(portfolio: Portfolio): ScoreResult {
  const checks: ScoreCheck[] = [
    {
      id: 'bio',
      label: 'A bio that says something',
      ok: portfolio.bio.length >= 80,
      points: 15,
      tip: 'Write 2–3 sentences: what you do, who you do it for, and one thing you are proud of.',
    },
    {
      id: 'headline',
      label: 'A specific headline',
      ok: portfolio.headline.length >= 12 && portfolio.headline.length <= 80,
      points: 10,
      tip: 'Say the role plainly — “Frontend developer · React and TypeScript” beats “Passionate coder”.',
    },
    {
      id: 'projects',
      label: 'At least two projects',
      ok: portfolio.projects.length >= 2,
      points: 20,
      tip: 'Two small, real projects read better than one ambitious one with no link.',
    },
    {
      id: 'measurable',
      label: 'A project with a number',
      ok: portfolio.projects.some((project) => MEASURABLE.test(project.summary)),
      points: 15,
      tip: 'Add a measurable result: “cut load time by 40%”, “used by 120 students”, “3 clients”.',
    },
    {
      id: 'skills',
      label: 'Grouped skills',
      ok: portfolio.skills.length >= 2,
      points: 10,
      tip: 'Group skills by what they are for (Build, Data, Design) instead of one long list.',
    },
    {
      id: 'experience',
      label: 'Experience or education',
      ok: portfolio.experience.length >= 1,
      points: 10,
      tip: 'An internship, a course, a freelance client — anything with a name and a date.',
    },
    {
      id: 'contact',
      label: 'A way to reach you',
      ok: Boolean(portfolio.contact.email || portfolio.contact.github || portfolio.contact.linkedin),
      points: 10,
      tip: 'Add an email or a GitHub profile so a recruiter can act on what they just read.',
    },
    {
      id: 'links',
      label: 'Links on your projects',
      ok: portfolio.projects.some((project) => Boolean(project.link)),
      points: 10,
      tip: 'Link at least one live project or repository — proof beats description.',
    },
  ]

  const score = checks.reduce((total, check) => total + (check.ok ? check.points : 0), 0)
  return { score, checks }
}
