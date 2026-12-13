import type { FastifyInstance } from 'fastify'
import type { AuthResponse, MeResponse } from '../../shared/api-types'
import {
  createSessionToken,
  hashPassword,
  hashToken,
  toPublicUser,
  verifyDummyPassword,
  verifyPassword,
} from '../auth'
import type { AppContext } from '../context'
import { conflict, tooManyRequests, unauthorized } from '../errors'
import {
  clearSessionCookie,
  getCurrentUser,
  getSessionToken,
  setSessionCookie,
} from '../session'
import { parseCredentials } from '../validation'

export async function registerAuthRoutes(
  app: FastifyInstance,
  context: AppContext,
): Promise<void> {
  const { repos, now, sessionTtlSeconds } = context

  function sessionExpiry(): string {
    return new Date(now().getTime() + sessionTtlSeconds * 1000).toISOString()
  }

  function issueSession(userId: number): string {
    const { token, tokenHash } = createSessionToken()
    const createdAt = now().toISOString()
    repos.createSession({
      tokenHash,
      userId,
      createdAt,
      expiresAt: sessionExpiry(),
    })
    return token
  }

  app.post('/api/auth/register', async (request, reply) => {
    const credentials = parseCredentials(request.body)
    if (repos.findUserByKey(credentials.usernameKey)) {
      throw conflict('用户名已被使用', 'USERNAME_TAKEN')
    }

    const { passwordHash, passwordSalt } = await hashPassword(credentials.password)
    let user: ReturnType<typeof repos.createUser>
    try {
      user = repos.createUser({
        username: credentials.username,
        usernameKey: credentials.usernameKey,
        passwordHash,
        passwordSalt,
        createdAt: now().toISOString(),
      })
    } catch (error) {
      if (String(error).includes('UNIQUE')) {
        throw conflict('用户名已被使用', 'USERNAME_TAKEN')
      }
      throw error
    }

    repos.deleteExpiredSessions(now().toISOString())
    const token = issueSession(Number(user.id))
    setSessionCookie(reply, token, context)
    const response: AuthResponse = { user: toPublicUser(user) }
    return reply.code(201).send(response)
  })

  app.post('/api/auth/login', async (request, reply) => {
    const credentials = parseCredentials(request.body)
    const rateKey = `${request.ip}:${credentials.usernameKey}`
    const nowMs = now().getTime()
    if (context.limiter.check(rateKey, nowMs)) {
      throw tooManyRequests('登录尝试过于频繁，请稍后再试')
    }

    const user = repos.findUserByKey(credentials.usernameKey)
    if (!user) {
      await verifyDummyPassword(credentials.password)
      context.limiter.recordFailure(rateKey, nowMs)
      throw unauthorized('用户名或密码错误')
    }

    const valid = await verifyPassword(
      credentials.password,
      user.password_hash,
      user.password_salt,
    )
    if (!valid) {
      context.limiter.recordFailure(rateKey, nowMs)
      throw unauthorized('用户名或密码错误')
    }

    context.limiter.clear(rateKey)
    repos.deleteExpiredSessions(now().toISOString())
    const token = issueSession(Number(user.id))
    setSessionCookie(reply, token, context)
    const response: AuthResponse = { user: toPublicUser(user) }
    return reply.code(200).send(response)
  })

  app.post('/api/auth/logout', async (request, reply) => {
    const token = getSessionToken(request)
    if (token) {
      repos.deleteSession(hashToken(token))
    }
    clearSessionCookie(reply, context)
    return reply.code(204).send()
  })

  app.get('/api/auth/me', async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    const user = getCurrentUser(request, context)
    const response: MeResponse = { user }
    return response
  })
}
