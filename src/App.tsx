import { usePath } from './lib/router'
import { AppShell } from './components/AppShell'
import { Landing } from './pages/Landing'
import { BuildPage } from './pages/BuildPage'
import { EditorPage } from './pages/EditorPage'
import { PublicPage } from './pages/PublicPage'
import { Dashboard } from './pages/Dashboard'

export function App() {
  const path = usePath()

  if (path === '/' || path === '') {
    return <AppShell><Landing /></AppShell>
  }

  if (path.startsWith('/build')) {
    return <AppShell><BuildPage /></AppShell>
  }

  if (path.startsWith('/edit/')) {
    return <AppShell><EditorPage /></AppShell>
  }

  if (path.startsWith('/p/')) {
    return <PublicPage />
  }

  if (path.startsWith('/dashboard')) {
    return <AppShell><Dashboard /></AppShell>
  }

  return (
    <AppShell>
      <div className="not-found">
        <h1>Page not found</h1>
        <p>The page you asked for does not exist.</p>
        <a href="/" className="btn">Back to TwoMin</a>
      </div>
    </AppShell>
  )
}
