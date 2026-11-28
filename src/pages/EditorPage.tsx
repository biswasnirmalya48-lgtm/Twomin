import { useEffect, useState, useCallback } from 'react'
import { usePath, navigate } from '../lib/router'
import { useSession } from '../lib/session'
import { api } from '../lib/api'
import { ACCENTS, scorePortfolio, type TemplateId } from '../../shared/portfolio'
import { FONT_OPTIONS } from '../lib/config'
import { DesignPicker } from '../components/DesignPicker'
import { renderTemplate } from '../templates'

interface Portfolio {
  id: number
  handle: string
  published: boolean
  score: number
  updatedAt: string
  data: {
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
    contact: {
      email?: string
      github?: string
      linkedin?: string
      website?: string
    }
  }
}

const SECTION_KEYS = [
  { key: 'about', label: 'About' },
  { key: 'skills', label: 'Skills' },
  { key: 'projects', label: 'Projects' },
  { key: 'experience', label: 'Experience' },
  { key: 'contact', label: 'Contact' },
] as const

export function EditorPage() {
  const path = usePath()
  const id = Number(path.split('/edit/')[1]?.split('/')[0] || '0')
  const { user } = useSession()
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null)
  const [handle, setHandle] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [score, setScore] = useState<{ score: number; checks: readonly unknown[] } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (!user || !id) {
        setError('Sign in to edit your portfolio.')
        setLoading(false)
        return
      }
      const result = await api.get<{ portfolio: Portfolio }>(`/api/portfolios/${id}`)
      setPortfolio(result.portfolio)
      setHandle(result.portfolio.data.handle)
      const { score } = scorePortfolio(result.portfolio.data)
      setScore({ score, checks: [] })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load that portfolio.')
    } finally {
      setLoading(false)
    }
  }, [user, id])

  useEffect(() => {
    if (user && id) {
      load()
    } else if (!user) {
      setError('Sign in to edit your portfolio.')
      setLoading(false)
    } else {
      setError('Choose a portfolio from the dashboard.')
      setLoading(false)
    }
  }, [user, id, load])

  const update = useCallback((patch: Partial<Portfolio['data']>) => {
    setPortfolio((prev) => {
      if (!prev) return null
      const next = { ...prev, data: { ...prev.data, ...patch } as Portfolio['data'] }
      const { score } = scorePortfolio(next.data)
      setScore({ score, checks: [] })
      return next
    })
  }, [])

  const save = useCallback(async () => {
    if (!portfolio || !user) return
    setSaving(true)
    setError(null)
    try {
      const result = await api.put<{ portfolio: Portfolio }>(`/api/portfolios/${portfolio.id}`, {
        data: portfolio.data,
      })
      setPortfolio(result.portfolio)
      setHandle(result.portfolio.data.handle)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setSaving(false)
    }
  }, [portfolio, user])

  const publish = useCallback(async () => {
    if (!portfolio || !user) return
    setPublishing(true)
    setError(null)
    try {
      // Save first, so the page that goes live matches what is on screen.
      const saved = await api.put<{ portfolio: Portfolio }>(`/api/portfolios/${portfolio.id}`, {
        data: portfolio.data,
      })
      setPortfolio(saved.portfolio)
      setHandle(saved.portfolio.data.handle)
      const result = await api.post<{ portfolio: Portfolio }>(`/api/portfolios/${saved.portfolio.id}/publish`, {})
      setPortfolio(result.portfolio)
      navigate(`/p/${result.portfolio.handle}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish.')
    } finally {
      setPublishing(false)
    }
  }, [portfolio, user])

  const unpublish = useCallback(async () => {
    if (!portfolio || !user) return
    setPublishing(true)
    setError(null)
    try {
      const result = await api.post<{ portfolio: Portfolio }>(`/api/portfolios/${portfolio.id}/unpublish`, {})
      setPortfolio(result.portfolio)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unpublish.')
    } finally {
      setPublishing(false)
    }
  }, [portfolio, user])

  if (loading) {
    return (
      <div className="editor-loading">
        <p>Loading portfolio…</p>
      </div>
    )
  }

  if (error || !portfolio) {
    return (
      <div className="editor-error">
        <h1>{errorMessage(error)}</h1>
        <p>{error || 'That portfolio could not be loaded.'}</p>
      </div>
    )
  }

  const data = portfolio.data
  const fontFamily = FONT_OPTIONS.find((f) => f.id === data.theme.font)?.name || 'Inter'

  return (
    <div className="editor">
      <div className="editor-head">
        <h2>Edit portfolio</h2>
        <p className="editor-head-sub">{data.name || 'Untitled'} · {data.handle}</p>
      </div>

      <div className="editor-actions">
        <button className="btn" disabled={saving} onClick={save}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {portfolio.published ? (
          <button
            className="btn btn-secondary"
            disabled={publishing}
            onClick={unpublish}
          >
            {publishing ? 'Unpublishing…' : 'Unpublish'}
          </button>
        ) : (
          <button
            className="btn btn-primary"
            disabled={publishing}
            onClick={publish}
          >
            {publishing ? 'Publishing…' : 'Publish'}
          </button>
        )}
        {portfolio.published && (
          <a
            href={`/p/${data.handle}`}
            className="btn"
            target="_blank"
            rel="noopener noreferrer"
          >
            View live
          </a>
        )}
      </div>

      {error && <p className="editor-error-p">{error}</p>}

      <ContentEditor data={data} update={update} />

      <div className="editor-tweak">
        <div className="editor-tweak-group">
          <h3 className="editor-tweak-title">Design</h3>
          <DesignPicker
            portfolio={data}
            value={data.template}
            accent={data.theme.accent}
            font={fontFamily}
            onPick={(id) => update({ template: id })}
          />
        </div>

        <div className="editor-tweak-group">
          <h3 className="editor-tweak-title">Accent</h3>
          <div className="editor-tweak-accent" role="radiogroup">
            {ACCENTS.map((a) => (
              <button
                key={a}
                role="radio"
                aria-checked={data.theme.accent === a}
                className={`editor-tweak-swatch ${data.theme.accent === a ? 'is-active' : ''}`}
                style={{ backgroundColor: a }}
                onClick={() => update({ theme: { ...data.theme, accent: a } })}
                aria-label={`Accent ${a}`}
              />
            ))}
          </div>
        </div>

        <div className="editor-tweak-group">
          <h3 className="editor-tweak-title">Font</h3>
          <div className="editor-tweak-options">
            {FONT_OPTIONS.map((f) => (
              <button
                key={f.id}
                className={`editor-tweak-btn ${data.theme.font === f.id ? 'is-active' : ''}`}
                onClick={() => update({ theme: { ...data.theme, font: f.id } })}
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>

        <div className="editor-tweak-group">
          <h3 className="editor-tweak-title">Link</h3>
          <label className="editor-field-label editor-field-inline">
            {window.location.host}/p/
            <input
              className="editor-field editor-handle"
              value={handle}
              onChange={(e) => { setHandle(e.target.value); update({ handle: e.target.value }) }}
              placeholder="yourname"
            />
          </label>
          <p className="editor-block-hint">Lowercase letters, numbers and dashes. 3–30 characters.</p>
        </div>

        <div className="editor-tweak-group">
          <h3 className="editor-tweak-title">Sections</h3>
          <div className="editor-section-toggles">
            {SECTION_KEYS.map((s) => (
              <label key={s.key} className="editor-toggle">
                <input
                  type="checkbox"
                  checked={data.sections[s.key]}
                  onChange={(e) =>
                    update({
                      sections: {
                        ...data.sections,
                        [s.key]: e.target.checked,
                      },
                    })
                  }
                />
                <span>{s.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="editor-preview-panel">
        <h3 className="editor-preview-title">Preview</h3>
        <div className="editor-preview-frame">
          {renderTemplate(data.template, {
            portfolio: data,
            accent: data.theme.accent,
            font: fontFamily,
          })}
        </div>
      </div>

      <div className="editor-score">
        <h3 className="editor-score-title">Portfolio score</h3>
        {score && (
          <>
            <div className="editor-score-bar">
              <div className="editor-score-fill" style={{ width: `${score.score}%` }} />
              <span>{score.score} / 100</span>
            </div>
            <ul className="editor-score-checks">
              {[
                { label: 'A bio that says something', ok: data.bio.length >= 80 },
                { label: 'A specific headline', ok: data.headline.length >= 12 && data.headline.length <= 80 },
                { label: 'At least two projects', ok: data.projects.length >= 2 },
                {
                  label: 'A way to reach you',
                  ok: Boolean(data.contact.email || data.contact.github || data.contact.linkedin),
                },
                { label: 'Links on your projects', ok: data.projects.some((p) => Boolean(p.link)) },
              ].map((c) => (
                <li
                  key={c.label}
                  className={`editor-score-check ${c.ok ? 'is-ok' : 'is-missing'}`}
                >
                  <span className="editor-score-mark">{c.ok ? '✓' : '○'}</span>
                  <span>{c.label}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

function errorMessage(message: string | null): string {
  return message || 'Something went wrong.'
}

type PortfolioData = Portfolio['data']

/**
 * All the writing on the page. TwoMin allows one portfolio per account, so the
 * editor is the only place content changes — nothing is behind "make a new one".
 */
function ContentEditor({
  data,
  update,
}: {
  data: PortfolioData
  update: (patch: Partial<PortfolioData>) => void
}) {
  const setSkill = (index: number, patch: Partial<PortfolioData['skills'][number]>) =>
    update({ skills: data.skills.map((group, i) => (i === index ? { ...group, ...patch } : group)) })

  const setProject = (index: number, patch: Partial<PortfolioData['projects'][number]>) =>
    update({ projects: data.projects.map((project, i) => (i === index ? { ...project, ...patch } : project)) })

  const setExperience = (index: number, patch: Partial<PortfolioData['experience'][number]>) =>
    update({ experience: data.experience.map((item, i) => (i === index ? { ...item, ...patch } : item)) })

  const linesToItems = (value: string) => value.split(',').map((item) => item.trim())

  return (
    <div className="editor-tweak">
      <h3 className="editor-tweak-title">Content</h3>

      <div className="editor-content">
        <label className="editor-field-wrap">
          <span className="editor-field-label">Name</span>
          <input
            className="editor-field"
            value={data.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label className="editor-field-wrap">
          <span className="editor-field-label">Headline</span>
          <input
            className="editor-field"
            value={data.headline}
            onChange={(e) => update({ headline: e.target.value })}
            placeholder="Frontend developer · React and TypeScript"
          />
        </label>
        <label className="editor-field-wrap">
          <span className="editor-field-label">Location</span>
          <input
            className="editor-field"
            value={data.location || ''}
            onChange={(e) => update({ location: e.target.value })}
            placeholder="Kolkata, India"
          />
        </label>
        <label className="editor-field-wrap editor-field-wide">
          <span className="editor-field-label">About</span>
          <textarea
            className="editor-field"
            rows={4}
            value={data.bio}
            onChange={(e) => update({ bio: e.target.value })}
          />
        </label>
      </div>

      <div className="editor-subsection">
        <h4 className="editor-subsection-title">Skills</h4>
        {data.skills.map((group, index) => (
          <div key={`skill-${index}`} className="editor-repeat">
            <div className="editor-repeat-grid">
              <input
                className="editor-field"
                value={group.group}
                onChange={(e) => setSkill(index, { group: e.target.value })}
                placeholder="Group — Build, Data, Design"
                aria-label={`Skill group ${index + 1}`}
              />
              <input
                className="editor-field"
                value={group.items.join(', ')}
                onChange={(e) => setSkill(index, { items: linesToItems(e.target.value) })}
                placeholder="React, TypeScript, Tailwind CSS"
                aria-label={`Skills in group ${index + 1}`}
              />
            </div>
            <button
              className="editor-remove"
              onClick={() => update({ skills: data.skills.filter((_, i) => i !== index) })}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          className="btn btn-secondary editor-add"
          onClick={() => update({ skills: [...data.skills, { group: '', items: [] }] })}
        >
          Add skill group
        </button>
      </div>

      <div className="editor-subsection">
        <h4 className="editor-subsection-title">Projects</h4>
        {data.projects.map((project, index) => (
          <div key={`project-${index}`} className="editor-repeat">
            <div className="editor-repeat-grid">
              <input
                className="editor-field"
                value={project.name}
                onChange={(e) => setProject(index, { name: e.target.value })}
                placeholder="Project name"
                aria-label={`Project ${index + 1} name`}
              />
              <input
                className="editor-field"
                value={project.link || ''}
                onChange={(e) => setProject(index, { link: e.target.value })}
                placeholder="Live link or repo"
                aria-label={`Project ${index + 1} link`}
              />
            </div>
            <textarea
              className="editor-field"
              rows={2}
              value={project.summary}
              onChange={(e) => setProject(index, { summary: e.target.value })}
              placeholder="What it does, and one number if you have one"
              aria-label={`Project ${index + 1} summary`}
            />
            <input
              className="editor-field"
              value={project.stack.join(', ')}
              onChange={(e) => setProject(index, { stack: linesToItems(e.target.value) })}
              placeholder="React, Node, Postgres"
              aria-label={`Project ${index + 1} stack`}
            />
            <button
              className="editor-remove"
              onClick={() => update({ projects: data.projects.filter((_, i) => i !== index) })}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          className="btn btn-secondary editor-add"
          onClick={() => update({ projects: [...data.projects, { name: '', summary: '', stack: [], link: '' }] })}
        >
          Add project
        </button>
      </div>

      <div className="editor-subsection">
        <h4 className="editor-subsection-title">Experience</h4>
        {data.experience.map((item, index) => (
          <div key={`experience-${index}`} className="editor-repeat">
            <div className="editor-repeat-grid">
              <input
                className="editor-field"
                value={item.role}
                onChange={(e) => setExperience(index, { role: e.target.value })}
                placeholder="Role"
                aria-label={`Experience ${index + 1} role`}
              />
              <input
                className="editor-field"
                value={item.org}
                onChange={(e) => setExperience(index, { org: e.target.value })}
                placeholder="Company or school"
                aria-label={`Experience ${index + 1} organisation`}
              />
              <input
                className="editor-field"
                value={item.period}
                onChange={(e) => setExperience(index, { period: e.target.value })}
                placeholder="2022–2024"
                aria-label={`Experience ${index + 1} period`}
              />
            </div>
            <textarea
              className="editor-field"
              rows={2}
              value={item.detail || ''}
              onChange={(e) => setExperience(index, { detail: e.target.value })}
              placeholder="One line about what you did"
              aria-label={`Experience ${index + 1} detail`}
            />
            <button
              className="editor-remove"
              onClick={() => update({ experience: data.experience.filter((_, i) => i !== index) })}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          className="btn btn-secondary editor-add"
          onClick={() =>
            update({ experience: [...data.experience, { role: '', org: '', period: '', detail: '' }] })
          }
        >
          Add experience
        </button>
      </div>

      <div className="editor-subsection">
        <h4 className="editor-subsection-title">Contact</h4>
        <div className="editor-content">
          <label className="editor-field-wrap">
            <span className="editor-field-label">Email</span>
            <input
              className="editor-field"
              value={data.contact.email || ''}
              onChange={(e) => update({ contact: { ...data.contact, email: e.target.value } })}
              placeholder="you@example.com"
            />
          </label>
          <label className="editor-field-wrap">
            <span className="editor-field-label">GitHub</span>
            <input
              className="editor-field"
              value={data.contact.github || ''}
              onChange={(e) => update({ contact: { ...data.contact, github: e.target.value } })}
              placeholder="github.com/you"
            />
          </label>
          <label className="editor-field-wrap">
            <span className="editor-field-label">LinkedIn</span>
            <input
              className="editor-field"
              value={data.contact.linkedin || ''}
              onChange={(e) => update({ contact: { ...data.contact, linkedin: e.target.value } })}
              placeholder="linkedin.com/in/you"
            />
          </label>
          <label className="editor-field-wrap">
            <span className="editor-field-label">Website</span>
            <input
              className="editor-field"
              value={data.contact.website || ''}
              onChange={(e) => update({ contact: { ...data.contact, website: e.target.value } })}
              placeholder="yoursite.com"
            />
          </label>
        </div>
      </div>
    </div>
  )
}
