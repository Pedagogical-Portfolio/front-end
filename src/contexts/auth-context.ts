import { createContext } from 'react'
import type { AuthenticatedUser } from '@/services/authService'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  status: AuthStatus
  user: AuthenticatedUser | null
  login: (email: string, password: string) => Promise<void>
  refreshSession: () => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
