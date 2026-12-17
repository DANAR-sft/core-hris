import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { api, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../lib/api'
import type { AuthResponse, UserProfile } from '../types/api'
import { AuthContext } from './authContext'

function readStoredUser(): UserProfile | null {
  const raw = localStorage.getItem(USER_STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as UserProfile
  } catch {
    localStorage.removeItem(USER_STORAGE_KEY)
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY))
  const [user, setUser] = useState<UserProfile | null>(() => readStoredUser())
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)))

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => logout()
    window.addEventListener('corehris:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('corehris:unauthorized', handleUnauthorized)
  }, [logout])

  useEffect(() => {
    if (!token) return
    
    let cancelled = false

    api
      .get<UserProfile>('/api/auth/me')
      .then((res) => {
        if (cancelled) return
        setUser(res.data)
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.data))
      })
      .catch(() => {
        if (!cancelled) logout()
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [token, logout])

  const login = useCallback(async (email: string, password: string): Promise<UserProfile> => {
    const { data } = await api.post<AuthResponse>('/api/auth/login', { email, password })
    localStorage.setItem(TOKEN_STORAGE_KEY, data.accessToken)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user))
    setToken(data.accessToken)
    setUser(data.user)
    return data.user
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === 'AdminHR',
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
