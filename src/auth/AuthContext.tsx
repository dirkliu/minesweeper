import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import type { PublicUser } from '../../shared/api-types'
import { api, setUnauthorizedHandler } from '../api/client'

export type AuthStatus = 'loading' | 'ready'

export interface AuthContextValue {
  user: PublicUser | null
  status: AuthStatus
  login: (username: string, password: string) => Promise<PublicUser>
  register: (username: string, password: string) => Promise<PublicUser>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return value
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    api
      .me(controller.signal)
      .then((response) => {
        if (active) setUser(response.user)
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return
        // 网络失败时降级为游客，不阻断游戏。
      })
      .finally(() => {
        if (active) setStatus('ready')
      })

    const clearHandler = setUnauthorizedHandler(() => {
      setUser(null)
      setStatus('ready')
    })

    return () => {
      active = false
      controller.abort()
      clearHandler()
    }
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const response = await api.login(username, password)
    setUser(response.user)
    setStatus('ready')
    return response.user
  }, [])

  const register = useCallback(async (username: string, password: string) => {
    const response = await api.register(username, password)
    setUser(response.user)
    setStatus('ready')
    return response.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // 网络失败时仍然清空本地登录态。
    } finally {
      setUser(null)
      setStatus('ready')
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
