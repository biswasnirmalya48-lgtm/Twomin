import { useState, useCallback, useEffect } from 'react'
import { navigate } from '../lib/router'
import { useSession } from '../lib/session'
import { api } from '../lib/api'
import { isValidHandle, slugify, ACCENTS, type Portfolio, type TemplateId } from '../../shared/portfolio'
import { FONT_OPTIONS } from '../lib/config'
import { DesignPicker } from '../components/DesignPicker'
import { renderTemplate } from '../templates'
import { extractPdfText } from '../lib/pdf'

type Mode = 'questions' | 'resume' | 'link'
type DraftResult = { data: unknown; source: string; note?: string } | null

type LocalPortfolio = {
  id?: number
  handle: string
  template: TemplateId
  theme: { accent: string; font: 'serif' | 'sans' | 'mono'; density: 'comfortable' | 'compact' }
  sections: { about: boolean; skills: boolean; projects: boolean; experience: boolean; contact: boolean }
  name: string
  headline: string
  location?: string
  bio: string
  skills: { group: string; items: string[] }[]
  projects: { name: string; summary: string; stack: string[]; link?: string }[]
  experience: { role: string; org: string; period: string; detail?: string }[]
  contact: { email?: string; github?: string; linkedin?: string; website?: string }
}

type SavedPortfolio = {
  id: number
  handle: string
  published: boolean
  data: Portfolio
}

function toLocal(row: SavedPortfolio): LocalPortfolio {
  return { ...row.data, id: row.id }
}

const QUESTION_KEYS = [
  { key: 'role', label: 'What do you do?', placeholder: 'Frontend developer · React and TypeScript' },
  { key: 'location', label: 'Where are you?', placeholder: 'Kolkata, India' },
  { key: 'skills', label: 'What do you work with?', placeholder: 'React, TypeScript, Tailwind CSS' },
  { key: 'projects', label: 'What have you built?', placeholder: 'Option A: a small dashboard used by my team. Option B: a travel diary app.' },
  { key: 'experience', label: 'What have you done?', placeholder: '2021–2023: product designer at a small studio in Kolkata.' },
  { key: 'contact', label: 'How can people reach you?', placeholder: 'hello@example.com · github.com/you' },
]

interface DraftUser {
  name?: string
  role?: string
  location?: string
  skills?: string
  projects?: string
  experience?: string
  contact?: string
  about?: string
}

export function BuildPage() {
  const { user, authConfigured, loading: sessionLoading } = useSession()
  const [mode, setMode] = useState<Mode>('questions')
  const [draft, setDraft] = useState<DraftResult>(null)
  const [portfolio, setPortfolio] = useState<LocalPortfolio | null>(null)
  const [name, setName] = useState('')
  const [answers, setAnswers] = useState<DraftUser>({})
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [resumeText, setResumeText] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const [checkingExisting, setCheckingExisting] = useState(true)

  // One portfolio per account: if it already exists, go straight to its editor.
  useEffect(() => {
    if (sessionLoading) return
    if (!user) {
      setCheckingExisting(false)
      return
    }

    let alive = true
    api
      .get<{ portfolios: Array<{ id: number }> }>('/api/portfolios')
      .then((result) => {
        if (!alive) return
        const first = result.portfolios[0]
        if (first) {
          navigate(`/edit/${first.id}`)
          return
        }
        setCheckingExisting(false)
      })
      .catch(() => {
        if (alive) setCheckingExisting(false)
      })

    return () => {
      alive = false
    }
  }, [user, sessionLoading])

  const setAnswer = useCallback(
    (key: 'role' | 'location' | 'skills' | 'projects' | 'experience' | 'contact' | 'about' | 'name', value: string) => {
      setAnswers((prev) => ({ ...prev, [key]: value }))
    },
    [],
  )

  const buildDraft = useCallback(async () => {
    setError(null)
    setNote(null)

    if (mode === 'questions') {
      const all = [name, ...Object.values(answers)] as (string | undefined)[]
      if (!all.some((value) => (value || '').trim())) {
        setError('Add your name and a few answers first, then build a draft.')
        return
      }
    } else if (mode === 'resume' && !resumeText.trim()) {
      setError('Upload a PDF resume, or paste your resume text, then build a draft.')
      return
    } else if (mode === 'link' && !githubUrl.trim()) {
      setError('Paste your GitHub profile link first, like github.com/yourname.')
      return
    }

    setLoading(true)

    try {
      const body: Record<string, unknown> = { mode }
      if (mode === 'questions') {
        body.answers = { ...answers, name: name || undefined }
      } else if (mode === 'resume') {
        body.text = resumeText
      } else if (mode === 'link') {
        const github = await api.post<{
          profile: { login: string; name: string; bio: string; location: string; blog: string } | null
          repos: unknown[]
        }>('/api/import/github', { url: githubUrl.trim() })
        body.repos = github.repos
        body.text = [
          github.profile?.login ? `GitHub profile: https://github.com/${github.profile.login}` : githubUrl.trim(),
          github.profile?.name && `Name: ${github.profile.name}`,
          github.profile?.bio && `Bio: ${github.profile.bio}`,
          github.profile?.location && `Location: ${github.profile.location}`,
          github.profile?.blog && `Website: ${github.profile.blog}`,
        ]
          .filter(Boolean)
          .join('\n')
      }

      const result = await api.post<{ data: unknown; source: string; note?: string }>(
        '/api/ai/draft',
        body,
      )
      setDraft(result)
      setPortfolio(null)
      setShareUrl(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build a draft.')
    } finally {
      setLoading(false)
    }
  }, [mode, name, answers, resumeText, githubUrl])

  const loadPdfText = useCallback(async () => {
    if (!file) return
    setLoading(true)
    setError(null)
    try {
      const text = await extractPdfText(file)
      setResumeText(text)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that PDF.')
    } finally {
      setLoading(false)
    }
  }, [file])

  const pickAccent = (accent: string) => {
    if (!portfolio) return
    setPortfolio({ ...portfolio, theme: { ...portfolio.theme, accent } })
  }

  const pickFont = (font: string) => {
    if (!portfolio) return
    setPortfolio({ ...portfolio, theme: { ...portfolio.theme, font: font as LocalPortfolio['theme']['font'] } })
  }

  const updateDraft = useCallback((patch: Partial<LocalPortfolio>) => {
    if (!portfolio) return
    setPortfolio({ ...portfolio, ...patch })
  }, [])

  const savePortfolio = useCallback(async (): Promise<SavedPortfolio | null> => {
    if (!user || !portfolio) {
      setError('Sign in to save your portfolio.')
      return null
    }
    if (!isValidHandle(portfolio.handle)) {
      setError('Choose a valid link (3–30 lowercase letters, numbers or dashes).')
      return null
    }
    const row = portfolio.id
      ? (
          await api.put<{ portfolio: SavedPortfolio }>(`/api/portfolios/${portfolio.id}`, {
            data: portfolio,
          })
        ).portfolio
      : (await api.post<{ portfolio: SavedPortfolio }>('/api/portfolios', { data: portfolio }))
          .portfolio
    setPortfolio(toLocal(row))
    return row
  }, [user, portfolio])

  const onSave = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await savePortfolio()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setLoading(false)
    }
  }, [savePortfolio])

  const createPage = useCallback(async () => {
    setLoading(true)
    setError(null)
    setShareUrl(null)
    try {
      const saved = await savePortfolio()
      if (!saved) return
      const result = await api.post<{ portfolio: SavedPortfolio }>(
        `/api/portfolios/${saved.id}/publish`,
        {},
      )
      setPortfolio(toLocal(result.portfolio))
      setShareUrl(`${window.location.origin}/p/${result.portfolio.handle}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your page.')
    } finally {
      setLoading(false)
    }
  }, [savePortfolio])

  const previewHtml = portfolio
    ? renderTemplate(portfolio.template, {
        portfolio,
        accent: portfolio.theme.accent,
        font: FONT_OPTIONS.find((f) => f.id === portfolio.theme.font)?.name || 'Inter',
      })
    : null

  if (checkingExisting) {
    return (
      <div className="build">
        <div className="build-main">
          <div className="build-empty">
            <h3>One portfolio per account</h3>
            <p>If you already built one, we are opening its editor.</p>
          </div>
        </div>
      </div>
    )
  }

  if (!sessionLoading && !user && authConfigured) {
    return (
      <div className="build">
        <div className="build-main">
          <div className="build-empty">
            <h3>Sign in to build your portfolio</h3>
            <p>TwoMin keeps one portfolio per account, so we need to know who you are first.</p>
            <a className="btn btn-primary" href="/auth/freebuff/signin?returnTo=/build">
              Sign in with Freebuff
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="build">
      <div className="build-sidebar">
        <div className="build-step">
          <h2 className="build-step-title">How would you like to start?</h2>
          <div className="build-mode-tabs" role="tablist">
            {(['questions', 'resume', 'link'] as Mode[]).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                className={`build-mode-tab ${mode === m ? 'is-active' : ''}`}
                onClick={() => { setMode(m); setError(null) }}
              >
                {m === 'questions' ? 'Questions' : m === 'resume' ? 'Resume' : 'Link'}
              </button>
            ))}
          </div>
        </div>

        {mode === 'questions' && (
          <div className="build-block">
            <label className="build-field-label" htmlFor="build-name">
              Your name
            </label>
            <input
              id="build-name"
              className="build-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nirmalya Biswas"
            />
            {QUESTION_KEYS.map((q) => (
              <div key={q.key} className="build-field-group">
                <label className="build-field-label" htmlFor={`build-${q.key}`}>
                  {q.label}
                </label>
                <textarea
                  id={`build-${q.key}`}
                  className="build-field build-textarea"
                  rows={4}
                  value={(answers as any)[q.key] || ''}
                  onChange={(e) => setAnswer(q.key as any, e.target.value)}
                  placeholder={q.placeholder}
                />
              </div>
            ))}
          </div>
        )}

        {mode === 'resume' && (
          <div className="build-block">
            <label className="build-field-label">
              Upload a resume PDF
            </label>
            <div
              className="build-dropzone"
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) setFile(f) }}
              onClick={() => document.getElementById('resume-file')?.click()}
            >
              <input
                id="resume-file"
                type="file"
                accept="application/pdf"
                className="sr-only"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f) }}
              />
              {drag ? 'Drop the PDF here' : file ? file.name : 'Drop a PDF resume here, or click'}
              <span className="build-dropzone-hint">PDF only, up to 100 MB</span>
            </div>
            <button
              className="btn btn-secondary"
              disabled={!file || loading}
              onClick={loadPdfText}
            >
              {loading ? 'Reading PDF…' : 'Read PDF'}
            </button>
            {resumeText && (
              <p className="build-note build-note-p">
                TwoMin read {resumeText.length} characters. Edit below if you want.
              </p>
            )}
            <label className="build-field-label" htmlFor="build-resume-text">
              Or paste your resume text
            </label>
            <textarea
              id="build-resume-text"
              className="build-field build-textarea"
              rows={10}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume text here"
            />
          </div>
        )}

        {mode === 'link' && (
          <div className="build-block">
            <label className="build-field-label" htmlFor="build-github">
              GitHub profile link
            </label>
            <input
              id="build-github"
              className="build-field"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/yourname"
            />
            <p className="build-block-hint">Public repos only. No token is needed.</p>
          </div>
        )}

        <button className="btn btn-primary" disabled={loading} onClick={buildDraft}>
          {loading ? 'Building draft…' : 'Build a draft'}
        </button>

        {note && <p className="build-note build-note-p">{note}</p>}
        {error && <p className="build-error">{error}</p>}
      </div>

      <div className="build-main">
        {!draft && !portfolio && (
          <div className="build-empty">
            <h3>Your draft will appear here</h3>
            <p>Answer the questions, upload a resume, or paste a link, then build.</p>
          </div>
        )}

        {draft && !portfolio && (
          <div className="build-result">
            <div className="build-result-head">
              <h2>Draft ready</h2>
              {draft.source === 'ai' && (
                <p className="build-result-note">
                  AI wrote this draft from your answers. You can change anything below.
                </p>
              )}
              {draft.source === 'rules' && draft.note && (
                <p className="build-result-note">{draft.note}</p>
              )}
            </div>
            <div className="build-result-preview">
              {renderTemplate('editorial', {
                portfolio: draft.data as any,
                accent: ACCENTS[0],
                font: 'Inter',
              })}
            </div>
            <div className="build-result-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  const d = draft.data as Record<string, unknown>
                  setPortfolio({
                    handle: (d.handle as string) || slugify((d.name as string) || 'portfolio'),
                    template: 'editorial',
                    theme: { accent: ACCENTS[0], font: 'serif', density: 'comfortable' },
                    sections: { about: true, skills: true, projects: true, experience: true, contact: true },
                    name: d.name as string || 'Your name',
                    headline: d.headline as string || '',
                    location: d.location as string || '',
                    bio: d.bio as string || '',
                    skills: (d.skills || []) as LocalPortfolio['skills'],
                    projects: (d.projects || []) as LocalPortfolio['projects'],
                    experience: (d.experience || []) as LocalPortfolio['experience'],
                    contact: (d.contact || {}) as LocalPortfolio['contact'],
                  })
                }}
              >
                Use this draft
              </button>
            </div>
          </div>
        )}

        {portfolio && (
          <div className="build-edit">
            <div className="build-edit-head">
              <div>
                <h2>Edit your portfolio</h2>
                <p>Every change is saved locally until you hit Save.</p>
              </div>
              <div className="build-edit-actions">
                <button className="btn" disabled={loading} onClick={onSave}>
                  {loading ? 'Saving…' : 'Save'}
                </button>
                <button className="btn btn-primary" disabled={loading} onClick={createPage}>
                  {loading ? 'Creating…' : 'Create page'}
                </button>
              </div>
            </div>

            {shareUrl && (
              <div className="build-share" role="status">
                <p className="build-share-label">Your portfolio is live at this link</p>
                <div className="build-share-row">
                  <input className="build-field build-share-input" value={shareUrl} readOnly />
                  <button
                    className="btn"
                    onClick={() => {
                      void navigator.clipboard?.writeText(shareUrl).catch(() => {})
                    }}
                  >
                    Copy link
                  </button>
                  <a
                    className="btn btn-primary"
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open
                  </a>
                </div>
              </div>
            )}

            <div className="build-tweak">
              <div className="build-tweak-group">
                <h3 className="build-tweak-title">Design</h3>
                <DesignPicker
                  portfolio={portfolio}
                  value={portfolio.template}
                  accent={portfolio.theme.accent}
                  font={FONT_OPTIONS.find((f) => f.id === portfolio.theme.font)?.name || 'Inter'}
                  onPick={(id) => updateDraft({ template: id })}
                />
              </div>

              <div className="build-tweak-group">
                <h3 className="build-tweak-title">Accent</h3>
                <div className="build-tweak-accent" role="radiogroup">
                  {ACCENTS.map((a) => (
                    <button
                      key={a}
                      role="radio"
                      aria-checked={portfolio.theme.accent === a}
                      className={`build-tweak-swatch ${portfolio.theme.accent === a ? 'is-active' : ''}`}
                      style={{ backgroundColor: a }}
                      onClick={() => pickAccent(a)}
                      aria-label={`Accent ${a}`}
                    />
                  ))}
                </div>
              </div>

              <div className="build-tweak-group">
                <h3 className="build-tweak-title">Font</h3>
                <div className="build-tweak-options">
                  {FONT_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      className={`build-tweak-btn ${portfolio.theme.font === f.id ? 'is-active' : ''}`}
                      onClick={() => pickFont(f.id)}
                    >
                      {f.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="build-tweak-group">
                <h3 className="build-tweak-title">Link</h3>
                <label className="build-field-label build-field-inline">
                  {window.location.host}/p/
                  <input
                    className="build-field build-handle"
                    value={portfolio.handle}
                    onChange={(e) => updateDraft({ handle: e.target.value })}
                    placeholder="yourname"
                  />
                </label>
                <p className="build-block-hint">
                  Lowercase letters, numbers and dashes. 3–30 characters.
                </p>
              </div>
            </div>

            <div className="build-tweak">
              <h3 className="build-tweak-title">Sections</h3>
              <div className="build-section-toggles">
                {([
                  { key: 'about', label: 'About' },
                  { key: 'skills', label: 'Skills' },
                  { key: 'projects', label: 'Projects' },
                  { key: 'experience', label: 'Experience' },
                  { key: 'contact', label: 'Contact' },
                ] as const).map((s) => (
                  <label key={s.key} className="build-toggle">
                    <input
                      type="checkbox"
                      checked={portfolio.sections[s.key]}
                      onChange={(e) =>
                        updateDraft({
                          sections: {
                            ...portfolio.sections,
                            [s.key]: e.target.checked,
                          } as LocalPortfolio['sections'],
                        })
                      }
                    />
                    <span>{s.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="build-preview-panel">
              <h3 className="build-preview-title">Preview</h3>
              <div className="build-preview-frame">
                {previewHtml}
              </div>
            </div>

            {error && <p className="build-error">{error}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
