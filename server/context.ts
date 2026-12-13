import type { LoginRateLimiter } from './auth'
import type { Repositories } from './repositories'

export interface AppContext {
  repos: Repositories
  now: () => Date
  sessionTtlSeconds: number
  secureCookies: boolean
  limiter: LoginRateLimiter
}
