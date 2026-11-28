import { useEffect, useState } from 'react'
import { api } from './api'
import type { SessionUser } from './session'

export type MyPortfolio = {
  id: number
  handle: string
  published: boolean
  score: number
  updatedAt: string
}

/**
 * TwoMin keeps one portfolio per account (unique on user_sub), so every entry
 * point uses this to find the existing portfolio and send the user to its editor
 * instead of offering to create another.
 */
export function useMyPortfolio(user: SessionUser | null) {
  const [portfolio, setPortfolio] = useState<MyPortfolio | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      setPortfolio(null)
      setLoading(false)
      return
    }

    let alive = true
    setLoading(true)
    api
      .get<{ portfolios: MyPortfolio[] }>('/api/portfolios')
      .then((result) => {
        if (alive) setPortfolio(result.portfolios[0] ?? null)
      })
      .catch(() => {
        if (alive) setPortfolio(null)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [user])

  return { portfolio, loading }
}
