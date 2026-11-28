import type { Portfolio } from '../shared/portfolio'

export type Repo = {
  name: string
  description: string
  url: string
  language: string | null
  stars: number
}

export type DraftInput = {
  mode: 'questions' | 'resume' | 'link'
  answers?: Record<string, string>
  text?: string
  repos?: Repo[]
}

const SKILL_WORDS = [
  'javascript',
  'typescript',
  'react',
  'next.js',
  'node',
  'python',
  'java',
  'c++',
  'sql',
  'html',
  'css',
  'tailwind',
  'figma',
  'git',
  'docker',
  'aws',
  'cloudflare',
  'firebase',
  'mongodb',
  'postgresql',
  'rest',
  'graphql',
  'machine learning',
  'pandas',
  'numpy',
  'tensorflow',
  'pytorch',
  'excel',
  'photoshop',
  'illustrator',
  'seo',
  'content writing',
  'video editing',
]

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/
const LINK = /https?:\/\/[^\s,;]+/g

function cleanLines(text: string): string[] {
  return text
    .split(/\n|(?<=\.)\s{2,}/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 2)
}

function titleCase(value: string): string {
  return value.replace(/\b[a-z]/g, (char) => char.toUpperCase())
}

/**
 * A deterministic draft built only from what the person gave us.
 * Used when no AI key is configured, or when the model call fails.
 */
export function fallbackDraft(input: DraftInput): Partial<Portfolio> {
  const answers = input.answers ?? {}
  const text = (input.text ?? '').trim()

  const lines = cleanLines(text)
  const email = answers.contact?.match(EMAIL)?.[0] ?? text.match(EMAIL)?.[0]
  const links = [...text.matchAll(LINK)].map((match) => match[0])
  const github = links.find((link) => link.includes('github.com'))
  const linkedin = links.find((link) => link.includes('linkedin.com'))

  const name =
    answers.name?.trim() ||
    (lines[0] && lines[0].length <= 60 && !EMAIL.test(lines[0]) ? lines[0] : '') ||
    'Your name'

  const role =
    answers.role?.trim() ||
    (lines[1] && lines[1].length <= 80 && !EMAIL.test(lines[1]) ? lines[1] : '') ||
    ''

  const lowerText = `${text} ${answers.skills ?? ''} ${answers.projects ?? ''}`.toLowerCase()
  const detected = SKILL_WORDS.filter((word) => lowerText.includes(word))

  const rawSkills =
    answers.skills?.split(/[,•|/]/).map((item) => item.trim()).filter(Boolean) ??
    detected.map(titleCase)
  const skillItems = (rawSkills.length ? rawSkills : detected.map(titleCase))
    .map((item) => item.slice(0, 40))
    .filter(Boolean)
    .slice(0, 10)

  const projectLines = (answers.projects ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  const projects: Array<{
    name: string
    summary: string
    stack: string[]
    link?: string
  }> = (input.repos ?? []).slice(0, 5).map((repo) => ({
    name: repo.name.replace(/[-_]/g, ' '),
    summary: repo.description || `A ${repo.language ?? 'code'} project, published on GitHub.`,
    stack: repo.language ? [repo.language] : [],
    link: repo.url,
  }))

  if (projects.length === 0) {
    for (const line of projectLines.slice(0, 4)) {
      const [head, ...rest] = line.split(/\s[-–—:]\s/)
      projects.push({
        name: (head || line).slice(0, 60),
        summary: (rest.join(' — ') || '').slice(0, 300),
        stack: [],
      })
    }
  }

  const experience = lines
    .filter((line) => /\b(20\d{2}|19\d{2})\b/.test(line) && line.length < 160)
    .slice(0, 3)
    .map((line) => {
      const period = line.match(/\b((?:19|20)\d{2})\s*(?:[-–—to]+\s*((?:19|20)\d{2}|present))?/i)?.[0] ?? ''
      const rest = line.replace(period, '').replace(/^[\s,|·-]+/, '').slice(0, 90)
      const [role, org] = rest.split(/\s+(?:at|@|,)\s+/)
      return {
        role: (role || rest).slice(0, 60),
        org: (org || '').slice(0, 60),
        period: period.slice(0, 40),
      }
    })
    .filter((item) => item.role)

  const bioParts: string[] = []
  if (role) bioParts.push(`${name} is ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role.replace(/^a\s+/i, '')}.`)
  if (skillItems.length) bioParts.push(`Works with ${skillItems.slice(0, 4).join(', ')}.`)
  if (projects.length) bioParts.push(`Currently building ${projects[0].name}.`)
  if (!bioParts.length && text) bioParts.push(lines.slice(0, 3).join(' ').slice(0, 420))

  return {
    name,
    headline: role.slice(0, 90),
    bio: (answers.about || bioParts.join(' ')).slice(0, 900),
    skills: skillItems.length ? [{ group: 'Tools I use', items: skillItems }] : [],
    projects: projects.slice(0, 6),
    experience,
    contact: {
      email,
      github,
      linkedin,
    },
  }
}
