import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import cookie from '@fastify/cookie'
import fastifyStatic from '@fastify/static'
import Fastify from 'fastify'
import type { FastifyInstance } from 'fastify'
import { LoginRateLimiter } from './auth'
import type { AppContext } from './context'
import { openDatabase } from './db'
import { ApiError } from './errors'
import { registerAuthRoutes } from './routes/auth'
import { registerLeaderboardRoutes } from './routes/leaderboard'
import { registerRecordRoutes } from './routes/records'
import { Repositories } from './repositories'

export interface BuildAppOptions {
  databasePath?: string
  now?: () => Date
  secureCookies?: boolean
  staticDir?: string | null
  rateLimit?: boolean
  logger?: boolean
  sessionTtlSeconds?: number
}

const DEFAULT_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 16 * 1024,
  })

  const databasePath =
    options.databasePath ?? process.env.DATABASE_PATH ?? './data/minesweeper.db'
  const db = openDatabase(databasePath)
  const repos = new Repositories(db)
  const context: AppContext = {
    repos,
    now: options.now ?? (() => new Date()),
    sessionTtlSeconds: options.sessionTtlSeconds ?? DEFAULT_SESSION_TTL_SECONDS,
    secureCookies: options.secureCookies ?? process.env.NODE_ENV === 'production',
    limiter: new LoginRateLimiter(10, 15 * 60 * 1000, options.rateLimit !== false),
  }

  await app.register(cookie)

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.code(error.statusCode).send({
        error: { code: error.code, message: error.message },
      })
    }

    const statusCode = (error as { statusCode?: number }).statusCode
    if (statusCode === 413) {
      return reply.code(413).send({
        error: { code: 'PAYLOAD_TOO_LARGE', message: '请求内容过大' },
      })
    }
    if (statusCode === 400 || statusCode === 415) {
      return reply.code(statusCode).send({
        error: { code: 'INVALID_REQUEST', message: '请求内容格式不正确' },
      })
    }

    request.log.error(error)
    return reply.code(500).send({
      error: { code: 'INTERNAL', message: '服务器内部错误，请稍后再试' },
    })
  })

  await app.register(async (instance) => {
    await registerAuthRoutes(instance, context)
    await registerRecordRoutes(instance, context)
    await registerLeaderboardRoutes(instance, context)
  })

  app.get('/api/health', async () => ({ ok: true }))

  const staticDir =
    options.staticDir === null
      ? null
      : options.staticDir ?? (process.env.NODE_ENV === 'production' ? resolve('dist') : null)

  const hasStaticSite = Boolean(staticDir && existsSync(join(staticDir, 'index.html')))

  if (hasStaticSite && staticDir) {
    await app.register(fastifyStatic, {
      root: staticDir,
      prefix: '/',
      wildcard: false,
    })
  }

  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.code(404).send({
        error: { code: 'NOT_FOUND', message: '接口不存在' },
      })
    }
    if (
      hasStaticSite &&
      request.method === 'GET' &&
      request.headers.accept?.includes('text/html')
    ) {
      return reply.sendFile('index.html')
    }
    return reply.code(404).send({
      error: { code: 'NOT_FOUND', message: '页面不存在' },
    })
  })

  app.addHook('onClose', async () => {
    repos.close()
  })

  const nowIso = context.now().toISOString()
  repos.deleteExpiredSessions(nowIso)

  return app
}
