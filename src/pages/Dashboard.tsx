import { useEffect, useState, useCallback } from 'react'
import { Link, navigate } from '../lib/router'
import { useSession } from '../lib/session'
import { api } from '../lib/api'
import QRCode from 'qrcode'

interface MiniPortfolio {
  id: number
  handle: string
  published: boolean
  score: number
  updatedAt: string
}

function shareOrigin(): string {
  if (typeof window === 'undefined') return ''
  return window.location.origin
}

export function Dashboard() {
  const { user } = useSession()
  const [portfolios, setPortfolios] = useState<MiniPortfolio[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [shareHandle, setShareHandle] = useState<string | null>(null)
  const [qrSvg, setQrSvg] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await api.get<{ portfolios: MiniPortfolio[] }>('/api/portfolios')
      setPortfolios(result.portfolios)
    } catch {
      setError('Sign in to see your portfolios.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
    else {
      setError('Sign in to see your portfolios.')
      setLoading(false)
    }
  }, [user, load])

  const create = useCallback(() => {
    navigate('/build')
  }, [])

  const openShare = useCallback((handle: string) => {
    setShareHandle(handle)
    setQrSvg(null)
  }, [])

  const closeShare = useCallback(() => {
    setShareHandle(null)
    setQrSvg(null)
  }, [])

  const origin = shareOrigin()
  const shareUrl = shareHandle ? `${origin}/p/${shareHandle}` : ''

  useEffect(() => {
    if (!shareUrl) return
    QRCode.toString(shareUrl, {
      type: 'svg',
      width: 160,
      margin: 2,
      color: { dark: '#111111', light: '#ffffff' },
    }).then((svg) => setQrSvg(svg)).catch(() => {})
  }, [shareUrl])

  const copyLink = useCallback(() => {
    if (!navigator.clipboard) return
    navigator.clipboard.writeText(shareUrl).then(closeShare).catch(() => {})
  }, [shareUrl, closeShare])

  return (
    <div className="dashboard">
      <div className="dashboard-head">
        <div>
          <h1 className="dashboard-title">My portfolio</h1>
          <p className="dashboard-sub">One portfolio per account, edited in place.</p>
        </div>
        {!loading && !error && portfolios.length === 0 && (
          <button className="btn btn-primary" onClick={create}>
            Create portfolio
          </button>
        )}
      </div>

      {loading && (
        <div className="dashboard-loading">
          <p>Loading…</p>
        </div>
      )}

      {error && (
        <div className="dashboard-error">
          <p>{error}</p>
          <button className="btn" onClick={load}>Try again</button>
        </div>
      )}

      {!loading && !error && portfolios.length === 0 && (
        <div className="dashboard-empty">
          <h2>You have not started one yet</h2>
          <p>Build a portfolio and it will show up here.</p>
          <button className="btn btn-primary" onClick={create}>Start a portfolio</button>
        </div>
      )}

      {!loading && !error && portfolios.length > 0 && (
        <ul className="dashboard-list">
          {portfolios.map((p) => (
            <li key={p.id} className="dashboard-item">
              <div className="dashboard-item-main">
                <div className="dashboard-item-head">
                  <span className="dashboard-handle">{p.handle}</span>
                  {p.published && <span className="dashboard-badge">Published</span>}
                  {!p.published && <span className="dashboard-badge dashboard-badge--draft">Draft</span>}
                </div>
                <p className="dashboard-item-meta">
                  Updated {new Date(p.updatedAt).toLocaleDateString()}
                </p>
              </div>
              <div className="dashboard-item-actions">
                {p.published && (
                  <button
                    className="btn"
                    onClick={() => openShare(p.handle)}
                    aria-label="Share"
                  >
                    Share
                  </button>
                )}
                <Link href={`/edit/${p.id}`} className="btn">
                  Edit
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="dashboard-foot">
        <p>
          TwoMin · one portfolio per account
          {portfolios.length > 0 && (
            <>
              {' · '}
              <Link href={`/edit/${portfolios[0].id}`}>Edit my portfolio</Link>
            </>
          )}
        </p>
      </div>

      {shareHandle && (
        <div
          className="dashboard-share-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Share"
        >
          <div className="dashboard-share">
            <div className="dashboard-share-head">
              <h3>Share {shareHandle}</h3>
              <button
                className="dashboard-share-close"
                onClick={closeShare}
                aria-label="Close"
              >
                Close
              </button>
            </div>
            <div className="dashboard-share-link">{shareUrl}</div>
            {qrSvg && (
              <div className="dashboard-share-qr">
                <img src={qrSvg} alt="QR code for the share link" className="dashboard-share-img" />
              </div>
            )}
            <p className="dashboard-share-hint">
              The link is <code>{shareUrl}</code>.
              Anyone with the link can read it.
            </p>
            <button className="btn btn-primary" onClick={copyLink}>
              Copy link
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
