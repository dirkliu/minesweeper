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

describe('全服排行榜', () => {
  it('按每人最佳成绩排序，并排除自定义记录', async () => {
    const clock = createClock()
    const app = await setup({ now: clock.now })
    const alice = await registerUser(app, 'Alice')
    const bob = await registerUser(app, 'Bob')
    const carol = await registerUser(app, 'Carol')

    await submitRecord(app, alice, {
      clientGameId: 'alice-30',
      difficulty: 'beginner',
      seconds: 30,
    })
    clock.advanceSeconds(10)
    await submitRecord(app, alice, {
      clientGameId: 'alice-20',
      difficulty: 'beginner',
      seconds: 20,
    })
    clock.advanceSeconds(10)
    await submitRecord(app, bob, {
      clientGameId: 'bob-0020',
      difficulty: 'beginner',
      seconds: 20,
    })
    clock.advanceSeconds(10)
    await submitRecord(app, carol, {
      clientGameId: 'carol-10',
      difficulty: 'beginner',
      seconds: 10,
    })
    await submitRecord(app, carol, {
      clientGameId: 'carol-custom',
      difficulty: 'custom',
      seconds: 1,
      config: { rows: 5, cols: 5, mines: 3 },
    })

    const response = await app.inject({
      method: 'GET',
      url: '/api/leaderboard?difficulty=beginner',
    })
    expect(response.statusCode).toBe(200)
    const body = response.json() as {
      difficulty: string
      items: Array<{ rank: number; username: string; seconds: number }>
    }
    expect(body.difficulty).toBe('beginner')
    expect(body.items.map((item) => item.username)).toEqual(['Carol', 'Alice', 'Bob'])
    expect(body.items.map((item) => item.seconds)).toEqual([10, 20, 20])
    expect(body.items.map((item) => item.rank)).toEqual([1, 2, 3])
  })

  it('限制为前 20 名', async () => {
    const app = await setup()
    for (let i = 1; i <= 21; i += 1) {
      const username = `player${String(i).padStart(2, '0')}`
      const user = await registerUser(app, username)
      const response = await submitRecord(app, user, {
        clientGameId: `game-player-${String(i).padStart(2, '0')}`,
        difficulty: 'beginner',
        seconds: i,
      })
      expect(response.statusCode).toBe(201)
    }

    const response = await app.inject({
      method: 'GET',
      url: '/api/leaderboard?difficulty=beginner',
    })
    const body = response.json() as {
      items: Array<{ rank: number; username: string; seconds: number }>
    }
    expect(body.items).toHaveLength(20)
    expect(body.items[0]).toMatchObject({ rank: 1, username: 'player01', seconds: 1 })
    expect(body.items[19]).toMatchObject({ rank: 20, username: 'player20', seconds: 20 })
    expect(body.items.some((item) => item.username === 'player21')).toBe(false)
  })

  it('拒绝自定义难度查询，空榜返回空数组', async () => {
    const app = await setup()
    const custom = await app.inject({
      method: 'GET',
      url: '/api/leaderboard?difficulty=custom',
    })
    expect(custom.statusCode).toBe(400)

    const empty = await app.inject({
      method: 'GET',
      url: '/api/leaderboard?difficulty=expert',
    })
    expect(empty.statusCode).toBe(200)
    expect(empty.json()).toEqual({ difficulty: 'expert', items: [] })
  })

  it('公开接口无需登录即可访问', async () => {
    const app = await setup()
    const response = await app.inject({
      method: 'GET',
      url: '/api/leaderboard?difficulty=beginner',
    })
    expect(response.statusCode).toBe(200)
  })
})
