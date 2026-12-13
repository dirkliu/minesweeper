import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PublicUser } from '../../shared/api-types'
import { LeaderboardPage } from '../pages/LeaderboardPage'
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

const ENTRIES = [
  {
    rank: 1,
    username: 'carol',
    seconds: 8,
    completedAt: '2026-01-03T10:00:00.000Z',
  },
  {
    rank: 2,
    username: 'alice',
    seconds: 15,
    completedAt: '2026-01-02T10:00:00.000Z',
  },
  {
    rank: 3,
    username: 'bob',
    seconds: 20,
    completedAt: '2026-01-01T10:00:00.000Z',
  },
]

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('排行榜页面', () => {
  it('展示名次、玩家、用时并高亮当前用户', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/leaderboard')) {
        return jsonResponse({ difficulty: 'beginner', items: ENTRIES })
      }
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithAuth(<LeaderboardPage />, {
      user: USER,
      route: '/leaderboard?difficulty=beginner',
    })

    expect(await screen.findByText('carol')).toBeInTheDocument()
    expect(screen.getByText('008')).toBeInTheDocument()
    expect(screen.getByText('015')).toBeInTheDocument()
    expect(screen.getByText('020')).toBeInTheDocument()

    const aliceRow = screen.getByText('alice').closest('tr')
    expect(aliceRow).not.toBeNull()
    expect(aliceRow).toHaveClass('is-me')
    expect(within(aliceRow as HTMLElement).getByText('我')).toBeInTheDocument()

    const urls = fetchMock.mock.calls.map(([url]) => String(url))
    expect(urls[0]).toContain('/api/leaderboard?difficulty=beginner')
  })

  it('切换难度重新请求排行榜', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('difficulty=expert')) {
        return jsonResponse({ difficulty: 'expert', items: [] })
      }
      return jsonResponse({ difficulty: 'beginner', items: ENTRIES })
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithAuth(<LeaderboardPage />, {
      user: USER,
      route: '/leaderboard?difficulty=beginner',
    })
    await screen.findByText('carol')
    fireEvent.click(screen.getByRole('button', { name: '高级' }))

    expect(await screen.findByText(/这个难度还没有上榜记录/)).toBeInTheDocument()
    const urls = fetchMock.mock.calls.map(([url]) => String(url))
    expect(urls.some((url) => url.includes('difficulty=expert'))).toBe(true)
  })

  it('当前用户未上榜时给出提示', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          difficulty: 'beginner',
          items: ENTRIES.filter((entry) => entry.username !== 'alice'),
        }),
      ),
    )

    renderWithAuth(<LeaderboardPage />, {
      user: USER,
      route: '/leaderboard',
    })
    expect(await screen.findByText(/你还没有进入这个难度的前 20 名/)).toBeInTheDocument()
  })

  it('游客可浏览并看到登录提示', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ difficulty: 'beginner', items: ENTRIES })),
    )

    renderWithAuth(<LeaderboardPage />, { user: null, route: '/leaderboard' })
    expect(await screen.findByText('carol')).toBeInTheDocument()
    expect(screen.getByText(/登录后可以保留成绩并参与排名/)).toBeInTheDocument()
  })

  it('加载失败时展示重试', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: { code: 'INTERNAL', message: '排行榜加载失败' } }, 500),
      ),
    )

    renderWithAuth(<LeaderboardPage />, { user: USER, route: '/leaderboard' })
    expect(await screen.findByText('排行榜加载失败')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument()
  })
})
