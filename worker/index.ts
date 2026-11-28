import { Hono } from 'hono'
import { createFreebuffAuth, isSameOriginRequest, type FreebuffAuth, type FreebuffUser } from '@freebuff/auth'
import {
  isValidHandle,
  normalizePortfolio,
  scorePortfolio,
  slugify,
  type Portfolio,
} from '../shared/portfolio'
import { fallbackDraft, type DraftInput, type Repo } from './draft'
import { fetchGithub, generateDraft, type GithubProfile } from './ai'
import { extractPdfText, PdfExtractionError, readPdfUpload } from './pdf'

export interface Env {
  DB: D1Database
  ASSETS: Fetcher
  FREEBUFF_CLIENT_ID?: string
  FREEBUFF_ISSUER?: string
  APP_ORIGIN?: string
  OPENAI_API_KEY?: string
  AI_API_URL?: string
  AI_MODEL?: string
  /** ApyHub token for server-side resume PDF text extraction. Never sent to the browser. */
  APY_TOKEN?: string
  /** Optional GitHub token, used to lift the public API rate limit on profile imports. */
  GITHUB_TOKEN?: string
}

type SessionUser = {
  sub: string
  name?: string
  email?: string
  picture?: string
  local?: boolean
}

type Variables = { user: SessionUser | null }

type AppEnv = { Bindings: Env; Variables: Variables }

type PortfolioRow = {
  id: number
  handle: string
  data: string
  published: number
  score: number
  updated_at: string
}

let auth: FreebuffAuth | null = null

function isLoopback(origin: string): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)
}

function getAuth(env: Env): FreebuffAuth | null {
  if (!env.FREEBUFF_CLIENT_ID) return null
  if (!auth) {
    const baseUrl = env.APP_ORIGIN || 'http://localhost:8787'
    auth = createFreebuffAuth({
      clientId: env.FREEBUFF_CLIENT_ID,
      issuer: env.FREEBUFF_ISSUER,
      baseUrl,
      allowInsecureLocalhost: isLoopback(baseUrl),
    })
  }
  return auth
}

function toSessionUser(user: FreebuffUser): SessionUser {
  return {
    sub: user.sub,
    name: user.name,
    email: user.email,
    picture: user.picture,
  }
}

async function resolveUser(request: Request, env: Env): Promise<SessionUser | null> {
  if (auth) {
    const user = await auth.getUser(request)
    return user ? toSessionUser(user) : null
  }
  // Local-only preview identity so the app can be reviewed before auth is provisioned.
  const origin = env.APP_ORIGIN || ''
  if (isLoopback(origin)) {
    return { sub: 'local-preview', name: 'Local preview', local: true }
  }
  return null
}

let schemaPromise: Promise<void> | null = null

function ensureSchema(db: D1Database): Promise<void> {
  schemaPromise ??= db
    .batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS portfolios (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_sub TEXT NOT NULL,
          handle TEXT NOT NULL,
          data TEXT NOT NULL,
          published INTEGER NOT NULL DEFAULT 0,
          score INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
      ),
      db.prepare(
        'CREATE UNIQUE INDEX IF NOT EXISTS portfolios_handle_idx ON portfolios (lower(handle))',
      ),
      db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS portfolios_owner_idx ON portfolios (user_sub)'),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS ai_usage (
          user_sub TEXT NOT NULL,
          day TEXT NOT NULL,
          count INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (user_sub, day)
        )`,
      ),
    ])
    .then(() => undefined)

  return schemaPromise
}

const app = new Hono<AppEnv>()

app.use('/api/*', async (c, next) => {
  await ensureSchema(c.env.DB)
  await next()
  c.header('cache-control', 'private, no-store')
})

app.use('/api/*', async (c, next) => {
  c.set('user', await resolveUser(c.req.raw, c.env))
  await next()
})

function requireUser(c: { get: (key: 'user') => SessionUser | null }): SessionUser | null {
  return c.get('user')
}

function sameOrigin(c: { req: { raw: Request }; env: Env }): boolean {
  const origin = c.env.APP_ORIGIN || new URL(c.req.raw.url).origin
  return isSameOriginRequest(c.req.raw, origin)
}

function serialize(row: PortfolioRow) {
  const data = JSON.parse(row.data) as Portfolio
  return {
    id: row.id,
    handle: row.handle,
    published: Boolean(row.published),
    score: row.score,
    updatedAt: row.updated_at,
    data,
  }
}

function uniqueHandleError(error: unknown): boolean {
  return error instanceof Error && /unique/i.test(error.message)
}

app.get('/api/me', (c) => {
  const user = c.get('user')
  return c.json({ user, authConfigured: Boolean(c.env.FREEBUFF_CLIENT_ID) })
})

app.get('/api/portfolios', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)

  const rows = await c.env.DB.prepare(
    'SELECT id, handle, published, score, updated_at FROM portfolios WHERE user_sub = ? ORDER BY updated_at DESC',
  )
    .bind(user.sub)
    .all<{ id: number; handle: string; published: number; score: number; updated_at: string }>()

  return c.json({
    portfolios: (rows.results ?? []).map((row) => ({
      id: row.id,
      handle: row.handle,
      published: Boolean(row.published),
      score: row.score,
      updatedAt: row.updated_at,
    })),
  })
})

app.post('/api/portfolios', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)
  if (!sameOrigin(c)) return c.json({ error: 'Cross-site request blocked.' }, 403)

  const body = (await c.req.json().catch(() => ({}))) as { data?: unknown }
  const data = normalizePortfolio(body.data)
  const { score } = scorePortfolio(data)

  let handle = data.handle
  if (!isValidHandle(handle)) handle = slugify(data.name)
  data.handle = handle

  try {
    const row = await c.env.DB.prepare(
      `INSERT INTO portfolios (user_sub, handle, data, score, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       RETURNING id, handle, data, published, score, updated_at`,
    )
      .bind(user.sub, handle, JSON.stringify(data), score)
      .first<PortfolioRow>()

    if (!row) throw new Error('The portfolio could not be saved.')
    return c.json({ portfolio: serialize(row) }, 201)
  } catch (error) {
    if (uniqueHandleError(error)) {
      const existing = await c.env.DB.prepare('SELECT id FROM portfolios WHERE user_sub = ?')
        .bind(user.sub)
        .first<{ id: number }>()
      if (existing) return c.json({ error: 'You already have a portfolio.', existingId: existing.id }, 409)
      return c.json({ error: `The link “${handle}” is taken. Pick another one.` }, 409)
    }
    throw error
  }
})

app.get('/api/portfolios/:id', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)

  const row = await c.env.DB.prepare(
    'SELECT id, handle, data, published, score, updated_at FROM portfolios WHERE id = ? AND user_sub = ?',
  )
    .bind(Number(c.req.param('id')), user.sub)
    .first<PortfolioRow>()

  if (!row) return c.json({ error: 'Portfolio not found.' }, 404)
  return c.json({ portfolio: serialize(row) })
})

app.put('/api/portfolios/:id', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)
  if (!sameOrigin(c)) return c.json({ error: 'Cross-site request blocked.' }, 403)

  const body = (await c.req.json().catch(() => ({}))) as { data?: unknown }
  const data = normalizePortfolio(body.data)
  if (!isValidHandle(data.handle)) {
    return c.json({ error: 'Use 3–30 lowercase letters, numbers or dashes for the link.' }, 400)
  }

  const { score } = scorePortfolio(data)

  try {
    const row = await c.env.DB.prepare(
      `UPDATE portfolios
       SET handle = ?, data = ?, score = ?, updated_at = datetime('now')
       WHERE id = ? AND user_sub = ?
       RETURNING id, handle, data, published, score, updated_at`,
    )
      .bind(data.handle, JSON.stringify(data), score, Number(c.req.param('id')), user.sub)
      .first<PortfolioRow>()

    if (!row) return c.json({ error: 'Portfolio not found.' }, 404)
    return c.json({ portfolio: serialize(row) })
  } catch (error) {
    if (uniqueHandleError(error)) {
      return c.json({ error: `The link “${data.handle}” is taken. Pick another one.` }, 409)
    }
    throw error
  }
})

app.post('/api/portfolios/:id/publish', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)
  if (!sameOrigin(c)) return c.json({ error: 'Cross-site request blocked.' }, 403)

  const row = await c.env.DB.prepare('SELECT data FROM portfolios WHERE id = ? AND user_sub = ?')
    .bind(Number(c.req.param('id')), user.sub)
    .first<{ data: string }>()

  if (!row) return c.json({ error: 'Portfolio not found.' }, 404)

  const data = normalizePortfolio(JSON.parse(row.data))
  if (!isValidHandle(data.handle)) {
    return c.json({ error: 'Choose a valid link (3–30 lowercase letters, numbers or dashes) first.' }, 400)
  }

  const updated = await c.env.DB.prepare(
    `UPDATE portfolios SET published = 1, updated_at = datetime('now')
     WHERE id = ? AND user_sub = ?
     RETURNING id, handle, data, published, score, updated_at`,
  )
    .bind(Number(c.req.param('id')), user.sub)
    .first<PortfolioRow>()

  if (!updated) return c.json({ error: 'Portfolio not found.' }, 404)
  return c.json({ portfolio: serialize(updated) })
})

app.post('/api/portfolios/:id/unpublish', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)
  if (!sameOrigin(c)) return c.json({ error: 'Cross-site request blocked.' }, 403)

  const updated = await c.env.DB.prepare(
    `UPDATE portfolios SET published = 0, updated_at = datetime('now')
     WHERE id = ? AND user_sub = ?
     RETURNING id, handle, data, published, score, updated_at`,
  )
    .bind(Number(c.req.param('id')), user.sub)
    .first<PortfolioRow>()

  if (!updated) return c.json({ error: 'Portfolio not found.' }, 404)
  return c.json({ portfolio: serialize(updated) })
})

app.get('/api/public/:handle', async (c) => {
  const handle = c.req.param('handle').toLowerCase()
  if (!/^[a-z0-9-]{2,30}$/.test(handle)) return c.json({ error: 'Not found.' }, 404)

  const row = await c.env.DB.prepare(
    'SELECT id, handle, data, published, score, updated_at FROM portfolios WHERE lower(handle) = ? AND published = 1',
  )
    .bind(handle)
    .first<PortfolioRow>()

  if (!row) return c.json({ error: 'This portfolio is not published.' }, 404)
  c.header('cache-control', 'public, max-age=30')
  return c.json({ portfolio: serialize(row) })
})

app.post('/api/ai/draft', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)
  if (!sameOrigin(c)) return c.json({ error: 'Cross-site request blocked.' }, 403)

  const body = (await c.req.json().catch(() => ({}))) as Partial<DraftInput> & { skipAi?: boolean }
  const mode = body.mode === 'resume' || body.mode === 'link' ? body.mode : 'questions'
  const input: DraftInput = {
    mode,
    answers: body.answers,
    text: typeof body.text === 'string' ? body.text : undefined,
    repos: Array.isArray(body.repos) ? (body.repos as Repo[]) : undefined,
  }

  let draft: unknown
  let source: 'ai' | 'rules' = 'rules'
  let note: string | undefined

  if (c.env.OPENAI_API_KEY && !body.skipAi) {
    try {
      draft = await generateDraft(c.env, input)
      source = 'ai'
    } catch (error) {
      note = `AI drafting is unavailable right now, so this draft was built from your own words. ${error instanceof Error ? error.message : ''}`.trim()
    }
  } else if (!c.env.OPENAI_API_KEY) {
    note = 'Add an AI key in Sites → Secrets to have TwoMin write the bio and project copy. This draft was built from your answers.'
  }

  if (!draft) draft = fallbackDraft(input)

  const data = normalizePortfolio({
    ...(draft as Record<string, unknown>),
    handle: slugify(
      ((draft as Record<string, unknown>).name as string) || input.answers?.name || 'portfolio',
    ),
  })

  return c.json({ data, source, note })
})

app.post('/api/import/resume-pdf', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)
  if (!sameOrigin(c)) return c.json({ error: 'Cross-site request blocked.' }, 403)
  if (!c.env.APY_TOKEN) {
    return c.json(
      {
        error:
          'Resume PDF import is not set up yet. Add an APY_TOKEN secret (ApyHub) and upload the PDF again, or paste the resume text.',
        reason: 'config',
      },
      503,
    )
  }

  const form = await c.req.formData().catch(() => null)
  if (!form) {
    return c.json({ error: 'Send the resume as multipart/form-data in a field named “file”.' }, 400)
  }

  try {
    const file = await readPdfUpload(form)
    const result = await extractPdfText(file, c.env.APY_TOKEN)
    return c.json(result)
  } catch (error) {
    if (error instanceof PdfExtractionError) {
      return c.json({ error: error.message, reason: error.reason }, error.status)
    }
    console.error('pdf_import_error', error instanceof Error ? error.message : 'unknown')
    return c.json({ error: 'Resume PDF import failed. Try again in a moment.' }, 502)
  }
})

app.post('/api/import/github', async (c) => {
  const user = requireUser(c)
  if (!user) return c.json({ error: 'Sign in to continue.' }, 401)
  if (!sameOrigin(c)) return c.json({ error: 'Cross-site request blocked.' }, 403)

  const body = (await c.req.json().catch(() => ({}))) as { url?: string }
  const raw = (body.url ?? '').trim()
  const match = raw.match(/(?:github\.com\/)?([\w-]{1,39})\/?$/)
  if (!match) return c.json({ error: 'Paste a GitHub profile link, like github.com/yourname.' }, 400)

  try {
    const data = await fetchGithub(match[1], c.env.GITHUB_TOKEN)
    return c.json(data as { profile: GithubProfile | null; repos: Repo[] })
  } catch (error) {
    return c.json(
      { error: error instanceof Error ? error.message : 'GitHub could not be reached.' },
      502,
    )
  }
})

app.onError((error, c) => {
  console.error('api_error', error instanceof Error ? error.message : 'unknown')
  return c.json({ error: 'Something went wrong on our side. Try again.' }, 500)
})

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)

  if (url.pathname.startsWith('/api/')) {
    return app.fetch(request, env)
  }

  if (env.ASSETS) {
    const asset = await env.ASSETS.fetch(request)
    if (asset.status !== 404) return asset
    const index = await env.ASSETS.fetch(new URL('/', url.origin))
    if (index.status !== 404) {
      return new Response(index.body, { status: 200, headers: index.headers })
    }
  }

  return new Response('This deployment is missing its static assets.', {
    status: 503,
    headers: { 'content-type': 'text/plain' },
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const instance = getAuth(env)
    if (instance) {
      // Wrap the full handler so /auth/freebuff/* is handled and every other
      // path still reaches the API router or the static assets.
      return instance.wrap((req: Request) => handle(req, env))(request)
    }
    return handle(request, env)
  },
}
