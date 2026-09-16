import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  fetchCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  type AuthenticatedUser,
} from '@/services/authService'
import { getAccessToken } from '@/services/token-storage'
import { AuthContext, type AuthStatus } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  // Hidratação: se há token salvo, valida contra /auth/me (que já dispara
  // refresh automático via apiClient se o access token estiver vencido).
  useEffect(() => {
    let active = true

    if (!getAccessToken()) {
      setStatus('unauthenticated')
      return
    }

    fetchCurrentUser()
      .then((current) => {
        if (!active) return
        setUser(current)
        setStatus('authenticated')
      })
      .catch(() => {
        if (!active) return
        logoutRequest()
        setUser(null)
        setStatus('unauthenticated')
      })

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    await loginRequest(email, password)
    const current = await fetchCurrentUser()
    setUser(current)
    setStatus('authenticated')
  }, [])

  const refreshSession = useCallback(async () => {
    const current = await fetchCurrentUser()
    setUser(current)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(() => {
    logoutRequest()
    setUser(null)
    setStatus('unauthenticated')
  }, [])

  const value = useMemo(
    () => ({ status, user, login, refreshSession, logout }),
    [status, user, login, refreshSession, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
