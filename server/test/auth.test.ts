import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_PASSWORD,
  createClock,
  createTestApp,
  registerUser,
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

describe('认证 API', () => {
  it('注册成功并返回用户，不泄露密码字段', async () => {
    const app = await setup()
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'Alice', password: DEFAULT_PASSWORD },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json() as { user: Record<string, unknown> }
    expect(body.user).toMatchObject({ username: 'Alice' })
    expect(typeof body.user.id).toBe('number')
    expect(typeof body.user.createdAt).toBe('string')
    expect(body.user).not.toHaveProperty('password')
    expect(body.user).not.toHaveProperty('passwordHash')
    expect(body.user).not.toHaveProperty('password_hash')

    const setCookie = response.headers['set-cookie']
    const raw = Array.isArray(setCookie) ? setCookie.join(';') : String(setCookie)
    expect(raw).toContain('ms_session=')
    expect(raw).toContain('HttpOnly')
    expect(raw).toContain('SameSite=Lax')
  })

  it('用户名大小写与全半角不敏感地唯一', async () => {
    const app = await setup()
    await registerUser(app, 'Alice')
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'Ａlice', password: DEFAULT_PASSWORD },
    })
    expect(response.statusCode).toBe(409)
    expect(response.json()).toMatchObject({ error: { code: 'USERNAME_TAKEN' } })
  })

  it('拒绝非法用户名与密码', async () => {
    const app = await setup()
    const shortName = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'a', password: DEFAULT_PASSWORD },
    })
    expect(shortName.statusCode).toBe(400)
    expect(shortName.json()).toMatchObject({ error: { code: 'INVALID_USERNAME' } })

    const badChars = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'bad name', password: DEFAULT_PASSWORD },
    })
    expect(badChars.statusCode).toBe(400)

    const shortPassword = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'Bob', password: 'short' },
    })
    expect(shortPassword.statusCode).toBe(400)
    expect(shortPassword.json()).toMatchObject({ error: { code: 'INVALID_PASSWORD' } })
  })

  it('登录、me 与退出流程正确', async () => {
    const app = await setup()
    const user = await registerUser(app, 'Alice')

    const wrong = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'Alice', password: 'wrong-password' },
    })
    expect(wrong.statusCode).toBe(401)
    expect(wrong.json()).toMatchObject({
      error: { code: 'UNAUTHORIZED', message: '用户名或密码错误' },
    })

    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'alice', password: DEFAULT_PASSWORD },
    })
    expect(login.statusCode).toBe(200)

    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: user.cookie },
    })
    expect(me.statusCode).toBe(200)
    expect(me.json()).toMatchObject({ user: { username: 'Alice' } })

    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie: user.cookie },
    })
    expect(logout.statusCode).toBe(204)

    const afterLogout = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: user.cookie },
    })
    expect(afterLogout.json()).toEqual({ user: null })
  })

  it('会话过期后 me 返回 null', async () => {
    const clock = createClock()
    const app = await setup({ now: clock.now })
    const user = await registerUser(app, 'Alice')

    clock.advanceSeconds(8 * 24 * 60 * 60)
    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: user.cookie },
    })
    expect(me.json()).toEqual({ user: null })
  })

  it('未登录访问受保护接口返回 401', async () => {
    const app = await setup()
    const history = await app.inject({
      method: 'GET',
      url: '/api/me/history?difficulty=beginner',
    })
    expect(history.statusCode).toBe(401)
    expect(history.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } })
  })

  it('连续失败登录触发限流', async () => {
    const app = await setup({ rateLimit: true })
    let lastStatus = 0
    for (let i = 0; i < 11; i += 1) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'ghost', password: 'wrong-password' },
      })
      lastStatus = response.statusCode
    }
    expect(lastStatus).toBe(429)
  })
})
