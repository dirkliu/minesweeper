import type { FastifyReply, FastifyRequest } from 'fastify'
import type { PublicUser } from '../shared/api-types'
import { SESSION_COOKIE, hashToken } from './auth'
import type { AppContext } from './context'
import { unauthorized } from './errors'

export function getSessionToken(request: FastifyRequest): string | null {
  const cookie = request.cookies[SESSION_COOKIE]
  return typeof cookie === 'string' && cookie.length > 0 ? cookie : null
}

export function getCurrentUser(
  request: FastifyRequest,
  context: AppContext,
): PublicUser | null {
  const token = getSessionToken(request)
  if (!token) return null
  return context.repos.findSessionUser(hashToken(token), context.now().toISOString()) ?? null
}

export function requireUser(
  request: FastifyRequest,
  context: AppContext,
): PublicUser {
  const user = getCurrentUser(request, context)
  if (!user) throw unauthorized()
  return user
}

export function setSessionCookie(
  reply: FastifyReply,
  token: string,
  context: AppContext,
): void {
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: context.secureCookies,
    maxAge: context.sessionTtlSeconds,
  })
}

export function clearSessionCookie(reply: FastifyReply, context: AppContext): void {
  reply.clearCookie(SESSION_COOKIE, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: context.secureCookies,
  })
}
