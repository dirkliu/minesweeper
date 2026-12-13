import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PublicUser } from '../../shared/api-types'
import { HistoryPage } from '../pages/HistoryPage'
import { renderWithAuth } from './renderApp'

const USER: PublicUser = {
  id: 1,
  username: 'alice',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const RECORDS = [
  {
    id: 1,
    difficulty: 'beginner',
    seconds: 12,
    config: null,
    completedAt: '2026-01-01T10:00:00.000Z',
  },
  {
    id: 2,
    difficulty: 'beginner',
    seconds: 20,
    config: null,
    completedAt: '2026-01-02T10:00:00.000Z',
  },
]

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('我的战绩页面', () => {
  it('加载当前用户记录并按接口顺序展示', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/me/history')) {
        return jsonResponse({ items: RECORDS, total: 2, limit: 50, offset: 0 })
      }
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithAuth(<HistoryPage />, { user: USER, route: '/history?difficulty=beginner' })

    expect(await screen.findByText('012')).toBeInTheDocument()
    expect(screen.getByText('020')).toBeInTheDocument()
    expect(screen.getByText('次成功')).toBeInTheDocument()

    const urls = fetchMock.mock.calls.map(([url]) => String(url))
    expect(urls[0]).toContain('/api/me/history')
    expect(urls[0]).toContain('difficulty=beginner')
    expect(urls[0]).toContain('limit=50')
    expect(urls[0]).toContain('offset=0')
  })

  it('切换难度会重新请求并展示空状态', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (!url.includes('/api/me/history')) throw new Error(`unexpected ${url}`)
      if (url.includes('difficulty=intermediate')) {
        return jsonResponse({ items: [], total: 0, limit: 50, offset: 0 })
      }
      return jsonResponse({ items: RECORDS, total: 2, limit: 50, offset: 0 })
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithAuth(<HistoryPage />, { user: USER, route: '/history?difficulty=beginner' })
    await screen.findByText('012')
    fireEvent.click(screen.getByRole('button', { name: '中级' }))

    expect(await screen.findByText(/还没有这个难度的成功记录/)).toBeInTheDocument()
    const urls = fetchMock.mock.calls.map(([url]) => String(url))
    expect(urls.some((url) => url.includes('difficulty=intermediate'))).toBe(true)
  })

  it('自定义标签展示棋盘参数', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('difficulty=custom')) {
        return jsonResponse({
          items: [
            {
              id: 9,
              difficulty: 'custom',
              seconds: 7,
              config: { rows: 5, cols: 5, mines: 3 },
              completedAt: '2026-01-03T10:00:00.000Z',
            },
          ],
          total: 1,
          limit: 50,
          offset: 0,
        })
      }
      return jsonResponse({ items: RECORDS, total: 2, limit: 50, offset: 0 })
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithAuth(<HistoryPage />, { user: USER, route: '/history?difficulty=beginner' })
    await screen.findByText('012')
    fireEvent.click(screen.getByRole('button', { name: '自定义' }))

    expect(await screen.findByText('5 × 5 · 3 雷')).toBeInTheDocument()
    expect(screen.getByText('007')).toBeInTheDocument()
  })

  it('支持加载更多并追加下一页', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('offset=1')) {
        return jsonResponse({ items: [RECORDS[1]], total: 2, limit: 50, offset: 1 })
      }
      return jsonResponse({ items: [RECORDS[0]], total: 2, limit: 50, offset: 0 })
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithAuth(<HistoryPage />, { user: USER, route: '/history?difficulty=beginner' })
    await screen.findByText('012')
    fireEvent.click(screen.getByRole('button', { name: /加载更多/ }))

    expect(await screen.findByText('020')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /加载更多/ })).not.toBeInTheDocument()
    })
  })

  it('加载失败时展示错误和重试按钮', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: { code: 'INTERNAL', message: '加载失败，请稍后重试' } }, 500),
      ),
    )

    renderWithAuth(<HistoryPage />, { user: USER, route: '/history?difficulty=beginner' })
    expect(await screen.findByText('加载失败，请稍后重试')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument()
  })
})
