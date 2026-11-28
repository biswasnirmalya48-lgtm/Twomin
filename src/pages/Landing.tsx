import { Link } from '../lib/router'
import { useSession } from '../lib/session'
import { useMyPortfolio } from '../lib/portfolio'

export function Landing() {
  const { user, loading } = useSession()
  const { portfolio, loading: portfolioLoading } = useMyPortfolio(user)

  return (
    <div className="simple-hero">
      <h1 className="simple-title">Your portfolio, in two minutes.</h1>
      <p className="simple-lead">
        Fill in a few details, pick a look, and get a link you can send to anyone.
      </p>
      <div className="hero-actions simple-actions">
        {loading || portfolioLoading ? null : !user ? (
          <Link href="/build" className="btn btn-primary">
            Get started
          </Link>
        ) : portfolio ? (
          <>
            <Link href={`/edit/${portfolio.id}`} className="btn btn-primary">
              Edit my portfolio
            </Link>
            {portfolio.published && (
              <Link href={`/p/${portfolio.handle}`} className="btn">
                View live
              </Link>
            )}
          </>
        ) : (
          <Link href="/build" className="btn btn-primary">
            Create my portfolio
          </Link>
        )}
      </div>
    </div>
  )
}
