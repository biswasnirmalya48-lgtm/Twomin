import type { DraftInput, Repo } from './draft'

export type AiEnv = {
  OPENAI_API_KEY?: string
  AI_API_URL?: string
  AI_MODEL?: string
}

const DEFAULT_API_URL = 'https://freebuff.com/api/v1/paid'
const DEFAULT_MODEL = 'openai/gpt-oss-20b'

const SCHEMA = `{
  "name": string,
  "headline": string (max 80 chars, a plain role),
  "location": string,
  "bio": string (2-3 sentences, first person or third person, no clichés),
  "skills": [{ "group": string, "items": string[] }],
  "projects": [{ "name": string, "summary": string (1-2 sentences, include a number if the source has one), "stack": string[], "link": string }],
  "experience": [{ "role": string, "org": string, "period": string, "detail": string }],
  "contact": { "email": string, "github": string, "linkedin": string, "website": string }
}`

function systemPrompt(): string {
  return [
    'You turn a person’s raw notes into a clean, honest portfolio.',
    'Reply with JSON only — no markdown, no commentary.',
    `The JSON must match this shape exactly: ${SCHEMA}`,
    'Rules: never invent employers, metrics, projects or links that are not in the source.',
    'If a field is unknown, use an empty string or an empty array.',
    'Rewrite project descriptions to be concrete and professional, but keep them truthful.',
    'Write in English.',
  ].join('\n')
}

function userPrompt(input: DraftInput): string {
  if (input.mode === 'resume') {
    return `Source: an extracted resume. Build a portfolio from it.\n\n---\n${input.text ?? ''}\n---`
  }

  if (input.mode === 'link' && input.repos?.length) {
    const repos = input.repos
      .map((repo) => `- ${repo.name} (${repo.language ?? 'unknown'}): ${repo.description || 'no description'} — ${repo.url}`)
      .join('\n')
    return `Source: public GitHub repositories and a profile.\n\n${repos}\n\n${input.text ?? ''}`
  }

  const answers = input.answers ?? {}
  return [
    'Source: answers to a short form.',
    `Name: ${answers.name ?? ''}`,
    `What they do: ${answers.role ?? ''}`,
    `Location: ${answers.location ?? ''}`,
    `Skills: ${answers.skills ?? ''}`,
    `Projects: ${answers.projects ?? ''}`,
    `Experience: ${answers.experience ?? ''}`,
    `Contact: ${answers.contact ?? ''}`,
    `Extra notes: ${answers.about ?? ''}`,
    input.text ? `\nPasted text:\n${input.text}` : '',
  ].join('\n')
}

function stripFences(value: string): string {
  const trimmed = value.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return fenced ? fenced[1] : trimmed
}

export async function generateDraft(env: AiEnv, input: DraftInput): Promise<unknown> {
  if (!env.OPENAI_API_KEY) throw new Error('AI drafting is not configured.')

  const base = (env.AI_API_URL || DEFAULT_API_URL).replace(/\/$/, '')
  const model = env.AI_MODEL || DEFAULT_MODEL

  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt() },
        { role: 'user', content: userPrompt(input) },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`AI provider returned ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`)
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = payload.choices?.[0]?.message?.content
  if (!content) throw new Error('The AI provider returned an empty draft.')

  return JSON.parse(stripFences(content))
}

export type GithubProfile = {
  login: string
  name: string
  bio: string
  blog: string
  location: string
}

class GithubRateLimitError extends Error {}

const GITHUB_API = 'https://api.github.com'
const GITHUB_MIRROR = 'https://ungh.cc'

async function fetchGithubApi(
  username: string,
  token?: string,
): Promise<{ profile: GithubProfile | null; repos: Repo[] }> {
  const headers = {
    accept: 'application/vnd.github+json',
    'user-agent': 'twomin-portfolios',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  }

  const [profileResponse, reposResponse] = await Promise.all([
    fetch(`${GITHUB_API}/users/${encodeURIComponent(username)}`, {
      headers,
      signal: AbortSignal.timeout(10000),
    }),
    fetch(`${GITHUB_API}/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`, {
      headers,
      signal: AbortSignal.timeout(10000),
    }),
  ])

  if (profileResponse.status === 404) throw new Error(`No GitHub user called “${username}”.`)
  if (profileResponse.status === 403 || profileResponse.status === 429) {
    throw new GithubRateLimitError('GitHub rate limit reached.')
  }
  if (!profileResponse.ok) throw new Error(`GitHub returned ${profileResponse.status}.`)

  const profile = (await profileResponse.json()) as {
    login: string
    name: string | null
    bio: string | null
    blog: string | null
    location: string | null
  }

  const rawRepos = reposResponse.ok
    ? ((await reposResponse.json()) as {
        name: string
        description: string | null
        html_url: string
        language: string | null
        stargazers_count: number
        fork: boolean
      }[])
    : []

  const repos: Repo[] = rawRepos
    .filter((repo) => !repo.fork)
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .map((repo) => ({
      name: repo.name,
      description: repo.description ?? '',
      url: repo.html_url,
      language: repo.language,
      stars: repo.stargazers_count,
    }))

  return {
    profile: {
      login: profile.login,
      name: profile.name ?? '',
      bio: profile.bio ?? '',
      blog: profile.blog ?? '',
      location: profile.location ?? '',
    },
    repos,
  }
}

/**
 * ungh.cc mirrors GitHub's public data with its own caching, so imports keep
 * working when the unauthenticated GitHub API is rate limited. It exposes the
 * profile name and repositories, but no bio, location or language.
 */
async function fetchGithubMirror(
  username: string,
): Promise<{ profile: GithubProfile | null; repos: Repo[] }> {
  const [profileResponse, reposResponse] = await Promise.all([
    fetch(`${GITHUB_MIRROR}/users/${encodeURIComponent(username)}`, {
      signal: AbortSignal.timeout(10000),
    }),
    fetch(`${GITHUB_MIRROR}/users/${encodeURIComponent(username)}/repos`, {
      signal: AbortSignal.timeout(10000),
    }),
  ])

  if (profileResponse.status === 404) throw new Error(`No GitHub user called “${username}”.`)
  if (!profileResponse.ok) throw new Error('GitHub could not be reached. Paste your details instead.')

  const profile = (await profileResponse.json().catch(() => null)) as {
    user?: { username?: string; name?: string | null }
  } | null
  if (!profile?.user?.username) throw new Error(`No GitHub user called “${username}”.`)

  const rawRepos = reposResponse.ok
    ? (((await reposResponse.json().catch(() => null)) as {
        repos?: { name: string; repo: string; description: string | null; stars: number }[]
      } | null)?.repos ?? [])
    : []

  const repos: Repo[] = rawRepos
    .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))
    .map((repo) => ({
      name: repo.name,
      description: repo.description ?? '',
      url: `https://github.com/${repo.repo}`,
      language: null,
      stars: repo.stars ?? 0,
    }))

  return {
    profile: {
      login: profile.user.username,
      name: profile.user.name ?? '',
      bio: '',
      blog: '',
      location: '',
    },
    repos,
  }
}

export async function fetchGithub(
  username: string,
  token?: string,
): Promise<{ profile: GithubProfile | null; repos: Repo[] }> {
  try {
    return await fetchGithubApi(username, token)
  } catch (error) {
    if (!(error instanceof GithubRateLimitError)) throw error
    return fetchGithubMirror(username)
  }
}
