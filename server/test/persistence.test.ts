import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app'
import { registerUser, submitRecord } from './helpers'

const apps: FastifyInstance[] = []
const dirs: string[] = []

async function appWithDb(databasePath: string): Promise<FastifyInstance> {
  const app = await buildApp({
    databasePath,
    secureCookies: false,
    staticDir: null,
    rateLimit: false,
  })
  apps.push(app)
  return app
}

afterEach(async () => {
  await Promise.all(apps.map((app) => app.close()))
  apps.length = 0
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
  dirs.length = 0
})

describe('SQLite 持久化', () => {
  it('重启 API 后账号、会话与战绩仍然存在', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'minesweeper-v2-'))
    dirs.push(dir)
    const databasePath = join(dir, 'test.db')

    const first = await appWithDb(databasePath)
    const user = await registerUser(first, 'Alice')
    const created = await submitRecord(first, user, {
      clientGameId: 'persist-0001',
      difficulty: 'beginner',
      seconds: 33,
    })
    expect(created.statusCode).toBe(201)
    await first.close()
    apps.splice(apps.indexOf(first), 1)

    const second = await appWithDb(databasePath)
    const history = await second.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=beginner',
      headers: { cookie: user.cookie },
    })
    expect(history.statusCode).toBe(200)
    expect(history.json()).toMatchObject({
      total: 1,
      items: [{ seconds: 33 }],
    })
  })
})
