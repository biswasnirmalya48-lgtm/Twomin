import { useEffect, useState } from 'react'
import { usePath } from '../lib/router'
import { renderTemplate } from '../templates'
import { FONT_FAMILY } from '../templates/theme'
import type { Portfolio, TemplateId } from '../../shared/portfolio'

export function PublicPage() {
  const path = usePath()
  const handle = path.replace(/^\/p\//, '').split('/')[0] || ''
  const [data, setData] = useState<Portfolio | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    setError(null)
    setData(null)

    if (!handle || !/^[a-z0-9-]{2,30}$/.test(handle)) {
      setError('No portfolio at that link.')
      setLoading(false)
      return
    }

    fetch(`/api/public/${handle}`)
      .then((res) => res.json())
      .then((body) => {
        if (body && typeof body === 'object' && 'portfolio' in body) {
          const wrapped = body.portfolio as { data?: Portfolio; handle?: string }
          const p = wrapped?.data
          if (p && typeof p.handle === 'string') {
            setData(p)
            return
          }
        }
        setError('No portfolio at that link.')
      })
      .catch(() => setError('We could not reach that portfolio right now.'))
      .finally(() => setLoading(false))
  }, [handle])

  if (loading) {
    return (
      <div className="public public-loading">
        <div className="public-spinner" />
        <p>Loading portfolio…</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="public public-not-found">
        <h1>Not found</h1>
        <p>{error || 'That portfolio is not published yet.'}</p>
      </div>
    )
  }

  const p = data
  const font =
    p.theme.font === 'sans' ? 'sans'
    : p.theme.font === 'mono' ? 'mono'
    : 'serif'
  const fontFamily = FONT_FAMILY[font] || FONT_FAMILY.serif

  return (
    <>
      <div
        style={{
          '--cv-accent': p.theme.accent,
          fontFamily,
        } as React.CSSProperties}
      >
        {renderTemplate(p.template as TemplateId, {
          portfolio: p,
          accent: p.theme.accent,
          font: fontFamily,
        })}
      </div>
      <button className="public-print" type="button" onClick={() => window.print()}>
        Print / Save as PDF
      </button>
      <style>{`
        .public-print { position: fixed; right: 16px; bottom: 16px; z-index: 20; padding: 10px 14px; font: 600 12px/1 ui-sans-serif, system-ui, sans-serif; letter-spacing: 0.04em; text-transform: uppercase; color: #fff; background: #14110e; border: 0; border-radius: 2px; cursor: pointer; box-shadow: 0 2px 10px rgba(0,0,0,0.25); }
        .public-print:hover { background: var(--cv-accent, #B4472D); }
        @media print { .public-print { display: none !important; } }
        .public { min-height: 100vh; }
        .public-loading { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; }
        .public-spinner { width: 28px; height: 28px; border: 2px solid #e5e7eb; border-top-color: var(--cv-accent, #1F4E5F); border-radius: 50%; animation: spin 0.8s linear infinite; margin-bottom: 12px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .public-not-found { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; text-align: center; padding: 24px; }
        .public-not-found h1 { font-size: 1.25rem; }
        .public-not-found p { color: #6b7280; }
      `}</style>
    </>
  )
}
