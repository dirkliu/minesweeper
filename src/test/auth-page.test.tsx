import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { AuthPage } from '../pages/AuthPage'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderLoginPage() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/" element={<div>HOME_PAGE</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('登录/注册页', () => {
  it('展示表单并校验空输入', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/auth/me')) return jsonResponse({ user: null })
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderLoginPage()
    const form = await screen.findByRole('form', { name: '登录表单' })
    fireEvent.click(within(form).getByRole('button', { name: '登录' }))

    expect(await screen.findByText('用户名需为 2–20 个字符')).toBeInTheDocument()
    expect(screen.getByText('密码需为 8–72 个字符')).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/login'))).toHaveLength(0)
  })

  it('登录成功后跳回来源页面', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/auth/me')) return jsonResponse({ user: null })
      if (url.includes('/api/auth/login')) {
        expect(init?.method).toBe('POST')
        expect(JSON.parse(String(init?.body))).toEqual({
          username: 'alice',
          password: 'password123',
        })
        return jsonResponse({
          user: { id: 1, username: 'alice', createdAt: '2026-01-01T00:00:00.000Z' },
        })
      }
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderLoginPage()
    const form = await screen.findByRole('form', { name: '登录表单' })
    fireEvent.change(within(form).getByLabelText('用户名'), {
      target: { value: 'alice' },
    })
    fireEvent.change(within(form).getByLabelText('密码'), {
      target: { value: 'password123' },
    })
    fireEvent.click(within(form).getByRole('button', { name: '登录' }))

    expect(await screen.findByText('HOME_PAGE')).toBeInTheDocument()
  })

  it('服务端登录失败时展示错误信息', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/auth/me')) return jsonResponse({ user: null })
      if (url.includes('/api/auth/login')) {
        return jsonResponse(
          { error: { code: 'UNAUTHORIZED', message: '用户名或密码错误' } },
          401,
        )
      }
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderLoginPage()
    const form = await screen.findByRole('form', { name: '登录表单' })
    fireEvent.change(within(form).getByLabelText('用户名'), { target: { value: 'alice' } })
    fireEvent.change(within(form).getByLabelText('密码'), {
      target: { value: 'password123' },
    })
    fireEvent.click(within(form).getByRole('button', { name: '登录' }))

    expect(await screen.findByText('用户名或密码错误')).toBeInTheDocument()
  })

  it('注册模式要求确认密码并调用注册接口', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/auth/me')) return jsonResponse({ user: null })
      if (url.includes('/api/auth/register')) {
        expect(JSON.parse(String(init?.body))).toEqual({
          username: 'newbie',
          password: 'password123',
        })
        return jsonResponse(
          {
            user: { id: 2, username: 'newbie', createdAt: '2026-01-01T00:00:00.000Z' },
          },
          201,
        )
      }
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderLoginPage()
    await screen.findByRole('form', { name: '登录表单' })
    fireEvent.click(screen.getByRole('button', { name: '注册' }))

    const form = screen.getByRole('form', { name: '注册表单' })
    fireEvent.change(within(form).getByLabelText('用户名'), { target: { value: 'newbie' } })
    fireEvent.change(within(form).getByLabelText('密码'), {
      target: { value: 'password123' },
    })
    fireEvent.change(within(form).getByLabelText('确认密码'), {
      target: { value: 'password124' },
    })
    fireEvent.click(within(form).getByRole('button', { name: '注册并登录' }))
    expect(await screen.findByText('两次输入的密码不一致')).toBeInTheDocument()

    fireEvent.change(within(form).getByLabelText('确认密码'), {
      target: { value: 'password123' },
    })
    fireEvent.click(within(form).getByRole('button', { name: '注册并登录' }))
    expect(await screen.findByText('HOME_PAGE')).toBeInTheDocument()
  })

  it('已登录用户访问登录页会回到首页', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          user: { id: 1, username: 'alice', createdAt: '2026-01-01T00:00:00.000Z' },
        }),
      ),
    )
    renderLoginPage()
    expect(await screen.findByText('HOME_PAGE')).toBeInTheDocument()
  })
})
