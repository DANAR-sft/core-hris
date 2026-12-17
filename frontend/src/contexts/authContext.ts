import { createContext, useContext } from 'react'
import type { UserProfile } from '../types/api'

export interface AuthContextValue {
  user: UserProfile | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  isAdmin: boolean
  login: (email: string, password: string) => Promise<UserProfile>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth wajib dipakai di dalam <AuthProvider>.')
  }
  return ctx
}
