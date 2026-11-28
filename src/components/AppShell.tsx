import { APP_NAME, APP_TAGLINE } from '../lib/config'
import { Link } from '../lib/router'
import { useSession } from '../lib/session'
import { SignInWithFreebuff, SignOutButton } from '@freebuff/auth/react'

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, authConfigured, loading } = useSession()

  return (
    <div className="shell">
      <header className="shell-header">
        <div className="shell-brand">
          <Link href="/" className="shell-logo" aria-label={APP_NAME}>
            {APP_NAME}
          </Link>
          <span className="shell-tag">{APP_TAGLINE}</span>
        </div>
        <nav className="shell-nav">
          {!loading && user ? (
            <>
              <Link href="/dashboard" className="shell-link">
                Dashboard
              </Link>
              {user.local && (
                <span className="shell-pill">Preview</span>
              )}
              {authConfigured && !user.local && (
                <SignOutButton className="shell-link shell-btn" returnTo="/">
                  Sign out
                </SignOutButton>
              )}
            </>
          ) : (
            <SignInWithFreebuff className="shell-btn" returnTo="/build">
              {authConfigured ? 'Sign in' : 'Sign in to start'}
            </SignInWithFreebuff>
          )}
        </nav>
      </header>
      <main className="shell-main">{children}</main>
      <footer className="shell-footer">
        <span className="shell-foot">
          Built with TwoMin · shareable link, QR code and printable PDF
        </span>
      </footer>
    </div>
  )
}
