import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app'
import type { BuildAppOptions } from '../app'

export const DEFAULT_PASSWORD = 'password123'

export function createClock(start = '2026-01-01T00:00:00.000Z') {
  let current = Date.parse(start)
  return {
    now: () => new Date(current),
    advanceSeconds(seconds: number): void {
      current += seconds * 1000
    },
  }
}

export async function createTestApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  return buildApp({
    databasePath: ':memory:',
    secureCookies: false,
    staticDir: null,
    rateLimit: false,
    ...options,
  })
}

function extractSessionCookie(setCookie: string | string[] | undefined): string {
  const values = Array.isArray(setCookie)
    ? setCookie
    : typeof setCookie === 'string'
      ? [setCookie]
      : []
  const session = values.find((value) => value.startsWith('ms_session='))
  if (!session) throw new Error('响应中没有会话 Cookie')
  return session.split(';', 1)[0]!
}

export interface TestUser {
  id: number
  username: string
  cookie: string
}

export async function registerUser(
  app: FastifyInstance,
  username: string,
  password = DEFAULT_PASSWORD,
): Promise<TestUser> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { username, password },
  })
  if (response.statusCode !== 201) {
    throw new Error(`注册失败: ${response.statusCode} ${response.body}`)
  }
  const body = response.json() as { user: { id: number; username: string } }
  return {
    id: body.user.id,
    username: body.user.username,
    cookie: extractSessionCookie(response.headers['set-cookie']),
  }
}

export async function submitRecord(
  app: FastifyInstance,
  user: TestUser,
  payload: {
    clientGameId: string
    difficulty: string
    seconds: number
    config?: { rows: number; cols: number; mines: number }
  },
) {
  return app.inject({
    method: 'POST',
    url: '/api/records',
    headers: { cookie: user.cookie },
    payload,
  })
}
