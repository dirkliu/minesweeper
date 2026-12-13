import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createClock,
  createTestApp,
  registerUser,
  submitRecord,
} from './helpers'

const apps: FastifyInstance[] = []

async function setup(options: Parameters<typeof createTestApp>[0] = {}) {
  const app = await createTestApp(options)
  apps.push(app)
  return app
}

afterEach(async () => {
  await Promise.all(apps.map((app) => app.close()))
  apps.length = 0
})

describe('战绩写入与个人历史', () => {
  it('登录用户写入记录，重复 clientGameId 幂等', async () => {
    const clock = createClock()
    const app = await setup({ now: clock.now })
    const user = await registerUser(app, 'Alice')

    const payload = {
      clientGameId: 'game-a-0001',
      difficulty: 'beginner',
      seconds: 30,
    }
    const first = await submitRecord(app, user, payload)
    expect(first.statusCode).toBe(201)
    expect(first.json()).toMatchObject({
      created: true,
      record: { seconds: 30, difficulty: 'beginner', config: null },
    })

    clock.advanceSeconds(5)
    const duplicate = await submitRecord(app, user, payload)
    expect(duplicate.statusCode).toBe(200)
    expect(duplicate.json()).toMatchObject({ created: false, record: { seconds: 30 } })

    const history = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=beginner',
      headers: { cookie: user.cookie },
    })
    expect(history.statusCode).toBe(200)
    expect(history.json()).toMatchObject({ total: 1, limit: 50, offset: 0 })
    expect((history.json() as { items: unknown[] }).items).toHaveLength(1)
  })

  it('拒绝未登录、非法难度、非法用时与非法自定义配置', async () => {
    const app = await setup()
    const user = await registerUser(app, 'Alice')

    const anonymous = await app.inject({
      method: 'POST',
      url: '/api/records',
      payload: { clientGameId: 'game-a-0001', difficulty: 'beginner', seconds: 10 },
    })
    expect(anonymous.statusCode).toBe(401)

    const badDifficulty = await submitRecord(app, user, {
      clientGameId: 'game-b-0001',
      difficulty: 'nightmare',
      seconds: 10,
    })
    expect(badDifficulty.statusCode).toBe(400)

    const zeroSeconds = await submitRecord(app, user, {
      clientGameId: 'game-c-0001',
      difficulty: 'beginner',
      seconds: 0,
    })
    expect(zeroSeconds.statusCode).toBe(400)

    const tooLong = await submitRecord(app, user, {
      clientGameId: 'game-d-0001',
      difficulty: 'beginner',
      seconds: 1000,
    })
    expect(tooLong.statusCode).toBe(400)

    const customWithoutConfig = await submitRecord(app, user, {
      clientGameId: 'game-e-0001',
      difficulty: 'custom',
      seconds: 10,
    })
    expect(customWithoutConfig.statusCode).toBe(400)

    const customBadConfig = await submitRecord(app, user, {
      clientGameId: 'game-f-0001',
      difficulty: 'custom',
      seconds: 10,
      config: { rows: 2, cols: 2, mines: 1 },
    })
    expect(customBadConfig.statusCode).toBe(400)
  })

  it('历史仅返回本人记录，并按用时升序、支持分页', async () => {
    const clock = createClock()
    const app = await setup({ now: clock.now })
    const alice = await registerUser(app, 'Alice')
    const bob = await registerUser(app, 'Bob')

    await submitRecord(app, alice, {
      clientGameId: 'alice-b-30',
      difficulty: 'beginner',
      seconds: 30,
    })
    clock.advanceSeconds(10)
    await submitRecord(app, alice, {
      clientGameId: 'alice-b-10',
      difficulty: 'beginner',
      seconds: 10,
    })
    clock.advanceSeconds(10)
    await submitRecord(app, alice, {
      clientGameId: 'alice-b-20',
      difficulty: 'beginner',
      seconds: 20,
    })
    await submitRecord(app, bob, {
      clientGameId: 'bob-b-01',
      difficulty: 'beginner',
      seconds: 1,
    })

    const aliceHistory = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=beginner',
      headers: { cookie: alice.cookie },
    })
    const aliceBody = aliceHistory.json() as {
      total: number
      items: Array<{ seconds: number; completedAt: string }>
    }
    expect(aliceBody.total).toBe(3)
    expect(aliceBody.items.map((item) => item.seconds)).toEqual([10, 20, 30])
    expect(typeof aliceBody.items[0]?.completedAt).toBe('string')

    const page = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=beginner&limit=1&offset=1',
      headers: { cookie: alice.cookie },
    })
    const pageBody = page.json() as { total: number; items: Array<{ seconds: number }> }
    expect(pageBody.total).toBe(3)
    expect(pageBody.items.map((item) => item.seconds)).toEqual([20])

    const bobHistory = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=beginner',
      headers: { cookie: bob.cookie },
    })
    expect((bobHistory.json() as { items: Array<{ seconds: number }> }).items.map((item) => item.seconds)).toEqual([1])
  })

  it('自定义记录保存棋盘参数并可出现在历史中', async () => {
    const app = await setup()
    const user = await registerUser(app, 'Alice')
    const created = await submitRecord(app, user, {
      clientGameId: 'custom-0001',
      difficulty: 'custom',
      seconds: 12,
      config: { rows: 5, cols: 5, mines: 3 },
    })
    expect(created.statusCode).toBe(201)

    const response = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=custom',
      headers: { cookie: user.cookie },
    })
    expect(response.json()).toMatchObject({
      items: [
        {
          difficulty: 'custom',
          seconds: 12,
          config: { rows: 5, cols: 5, mines: 3 },
        },
      ],
      total: 1,
    })
  })

  it('非法历史查询参数返回 400', async () => {
    const app = await setup()
    const user = await registerUser(app, 'Alice')
    const badDifficulty = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=nope',
      headers: { cookie: user.cookie },
    })
    expect(badDifficulty.statusCode).toBe(400)

    const badLimit = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=beginner&limit=0',
      headers: { cookie: user.cookie },
    })
    expect(badLimit.statusCode).toBe(400)
  })
})
