export type SessionUser = {
  sub: string
  name?: string
  email?: string
  picture?: string
  local?: boolean
}

export type MeResponse = {
  user: SessionUser | null
  authConfigured: boolean
}

import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

export function useSession() {
  const [state, setState] = useState<{ user: SessionUser | null; authConfigured: boolean; loading: boolean }>(
    { user: null, authConfigured: true, loading: true },
  )

  const refresh = useCallback(async () => {
    try {
      const data = await api.get<MeResponse>('/api/me')
      setState({ user: data.user, authConfigured: data.authConfigured, loading: false })
    } catch {
      setState({ user: null, authConfigured: true, loading: false })
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { ...state, refresh }
}
