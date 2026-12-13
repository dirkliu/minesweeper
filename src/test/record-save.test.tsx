import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PublicUser } from '../../shared/api-types'
import { useRecordSave } from '../hooks/useRecordSave'
import { renderApp } from './renderApp'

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

function getCells(): HTMLElement[] {
  return screen
    .getAllByRole('button')
    .filter((element) =>
      /^第 \d+ 行第 \d+ 列/.test(element.getAttribute('aria-label') ?? ''),
    )
}

async function startWinningCustomGame(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: /^自定义/ }))
  const dialog = screen.getByRole('dialog', { name: '自定义棋盘' })
  fireEvent.change(within(dialog).getByLabelText('行数'), { target: { value: '5' } })
  fireEvent.change(within(dialog).getByLabelText('列数'), { target: { value: '5' } })
  fireEvent.change(within(dialog).getByLabelText('雷数'), { target: { value: '16' } })
  fireEvent.click(within(dialog).getByRole('button', { name: '开始游戏' }))
  fireEvent.click(getCells()[12]!, { detail: 1 })
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('胜利成绩自动提交', () => {
  it('登录用户获胜后提交一次成绩并显示已保存', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === '/api/records') {
        const body = JSON.parse(String(init?.body)) as {
          clientGameId: string
          difficulty: string
          seconds: number
          config: { rows: number; cols: number; mines: number }
        }
        expect(body.difficulty).toBe('custom')
        expect(body.seconds).toBe(0)
        expect(body.config).toEqual({ rows: 5, cols: 5, mines: 16 })
        expect(body.clientGameId.length).toBeGreaterThan(8)
        return jsonResponse(
          {
            created: true,
            record: {
              id: 1,
              difficulty: 'custom',
              seconds: 0,
              config: body.config,
              completedAt: '2026-01-01T00:00:00.000Z',
            },
          },
          201,
        )
      }
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderApp({ user: USER })
    await startWinningCustomGame()

    expect(await screen.findByText('✓ 已保存到历史记录')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('游客获胜不提交成绩，并提示登录', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    renderApp()
    await startWinningCustomGame()

    expect(
      await screen.findByText(/登录后可将本次成绩写入历史与排行榜/),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('保存失败后可以重试成功', async () => {
    let attempts = 0
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) !== '/api/records') throw new Error('unexpected')
      attempts += 1
      if (attempts === 1) {
        return jsonResponse(
          { error: { code: 'INTERNAL', message: '网络开小差了' } },
          500,
        )
      }
      return jsonResponse(
        {
          created: true,
          record: {
            id: 2,
            difficulty: 'custom',
            seconds: 0,
            config: { rows: 5, cols: 5, mines: 16 },
            completedAt: '2026-01-01T00:00:00.000Z',
          },
        },
        201,
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    renderApp({ user: USER })
    await startWinningCustomGame()

    expect(await screen.findByText('网络开小差了')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('✓ 已保存到历史记录')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('同一局获胜不会重复提交', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ created: true }, 201))
    vi.stubGlobal('fetch', fetchMock)

    renderApp({ user: USER })
    await startWinningCustomGame()
    await screen.findByText('✓ 已保存到历史记录')

    // 触发多次重渲染（例如计时/悬停等状态变化不应产生第二次提交）
    fireEvent.click(screen.getByRole('button', { name: '查看棋盘' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })
})


describe('游客获胜后登录不追溯提交', () => {
  function Harness({ user }: { user: PublicUser | null }) {
    const { saveState } = useRecordSave({
      gameId: 'game-guest-0001',
      status: 'won',
      elapsed: 20,
      difficulty: 'beginner',
      config: { rows: 9, cols: 9, mines: 10 },
      user,
      authStatus: 'ready',
    })
    return <span data-testid="state">{saveState}</span>
  }

  it('游客获胜后登录不追溯提交，并标记为本局未保存', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const { rerender } = render(<Harness user={null} />)
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('guest'))

    rerender(<Harness user={USER} />)
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('skipped'))
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
