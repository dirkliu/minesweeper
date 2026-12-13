import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGameState, revealCell } from '../game/board'
import { PRESET_CONFIGS } from '../game/config'
import { createSeededRng } from '../game/random'
import { STORAGE_KEYS } from '../storage'
import { renderApp } from './renderApp'

const CELL_NAME = /^第 \d+ 行第 \d+ 列/

function getCells(): HTMLElement[] {
  return screen
    .getAllByRole('button')
    .filter((element) => CELL_NAME.test(element.getAttribute('aria-label') ?? ''))
}

function getMetric(name: RegExp): HTMLElement {
  return screen.getByRole('group', { name })
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('初始界面', () => {
  it('默认展示初级 9×9 棋盘与初始计数', () => {
    renderApp()
    expect(getCells()).toHaveLength(81)
    expect(getMetric(/剩余雷数 10/)).toBeInTheDocument()
    expect(getMetric(/用时 0 秒/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^初级/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText('准备就绪')).toBeInTheDocument()
  })

  it('渲染页头、玩法与最佳成绩区块', () => {
    renderApp()
    expect(screen.getByRole('link', { name: '扫雷首页' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '最佳成绩' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '玩法' })).toBeInTheDocument()
  })
})

describe('基础交互', () => {
  it('点击格子翻开并在 2 秒后更新计时', () => {
    vi.useFakeTimers()
    renderApp()
    const cells = getCells()
    fireEvent.click(cells[40]!, { detail: 1 })

    expect(screen.getAllByRole('button', { name: /，(空白|数字 \d)$/ }).length).toBeGreaterThan(0)

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(getMetric(/用时 2 秒/)).toBeInTheDocument()
  })

  it('右键循环 旗帜 → 问号 → 未翻开，并实时更新剩余雷数', () => {
    renderApp()
    const cells = getCells()
    const cell = cells[0]!

    fireEvent.contextMenu(cell)
    expect(cell).toHaveAccessibleName(/已插旗/)
    expect(getMetric(/剩余雷数 9/)).toBeInTheDocument()

    fireEvent.contextMenu(cell)
    expect(cell).toHaveAccessibleName(/问号/)
    expect(getMetric(/剩余雷数 10/)).toBeInTheDocument()

    fireEvent.contextMenu(cell)
    expect(cell).toHaveAccessibleName(/未翻开/)
    expect(getMetric(/剩余雷数 10/)).toBeInTheDocument()
  })

  it('重新开始会复位棋盘与计数', () => {
    renderApp()
    fireEvent.contextMenu(getCells()[0]!)
    expect(getMetric(/剩余雷数 9/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '重新开始本局' }))
    expect(getMetric(/剩余雷数 10/)).toBeInTheDocument()
    expect(getCells()[0]).toHaveAccessibleName(/未翻开/)
    expect(getMetric(/用时 0 秒/)).toBeInTheDocument()
  })

  it('切换中级会立即生成 16×16 新局并持久化设置', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: /^中级/ }))
    expect(getCells()).toHaveLength(256)
    expect(getMetric(/剩余雷数 40/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^中级/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(window.localStorage.getItem(STORAGE_KEYS.settings)).toContain('intermediate')
  })

  it('标记模式下轻点未翻开格会插旗', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: '标记' }))
    const cell = getCells()[0]!
    fireEvent.click(cell, { detail: 1 })
    expect(cell).toHaveAccessibleName(/已插旗/)
  })

  it('触屏长按 450ms 插旗，随后点击被抑制', () => {
    vi.useFakeTimers()
    renderApp()
    const cell = getCells()[0]!

    fireEvent.pointerDown(cell, { pointerType: 'touch', button: 0, clientX: 4, clientY: 4 })
    act(() => {
      vi.advanceTimersByTime(450)
    })
    expect(cell).toHaveAccessibleName(/已插旗/)

    fireEvent.pointerUp(cell)
    fireEvent.click(cell, { detail: 1 })
    expect(cell).toHaveAccessibleName(/已插旗/)
  })

  it('键盘 F 插旗，方向键移动焦点', () => {
    renderApp()
    const cells = getCells()
    cells[0]!.focus()
    fireEvent.keyDown(cells[0]!, { key: 'f' })
    expect(cells[0]).toHaveAccessibleName(/已插旗/)

    fireEvent.keyDown(cells[0]!, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAccessibleName(/第 1 行第 2 列/)

    // detail=0 模拟键盘触发的按钮点击，应走翻开路径
    fireEvent.click(document.activeElement as HTMLElement, { detail: 0 })
    expect(document.activeElement).toHaveAccessibleName(/，(空白|数字 \d)$/)
  })

  it('清除当前难度最佳成绩需二次确认', () => {
    window.localStorage.setItem(STORAGE_KEYS.best, JSON.stringify({ beginner: 23 }))
    renderApp()
    expect(screen.getByText('023')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '清除当前难度记录' }))
    fireEvent.click(screen.getByRole('button', { name: '确认' }))

    expect(screen.queryByText('023')).not.toBeInTheDocument()
    const stored = JSON.parse(
      window.localStorage.getItem(STORAGE_KEYS.best) ?? '{}',
    ) as Record<string, number>
    expect(stored.beginner).toBeUndefined()
  })
})

describe('失败流程', () => {
  it('踩雷后展示失败浮层，计时停止且交互锁定', () => {
    const seed = 2026
    const preview = revealCell(
      createGameState(PRESET_CONFIGS.beginner),
      40,
      createSeededRng(seed),
    )
    expect(preview.status).toBe('playing')
    const mineIndex = preview.cells.findIndex((cell) => cell.mine)
    expect(mineIndex).toBeGreaterThanOrEqual(0)

    renderApp({ rng: createSeededRng(seed) })
    fireEvent.click(getCells()[40]!, { detail: 1 })
    fireEvent.click(getCells()[mineIndex]!, { detail: 1 })

    const dialog = screen.getByRole('dialog', { name: '踩到地雷了' })
    expect(dialog).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '再来一局' })).toBeInTheDocument()
    expect(getMetric(/用时 0 秒/)).toBeInTheDocument()

    getCells()[0]!.focus()
    fireEvent.keyDown(getCells()[0]!, { key: 'f' })
    expect(getMetric(/剩余雷数 10/)).toBeInTheDocument()
  })
})

describe('自定义棋盘与胜负', () => {
  it('拦截非法自定义参数', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: /^自定义/ }))
    const dialog = screen.getByRole('dialog', { name: '自定义棋盘' })
    const rows = within(dialog).getByLabelText('行数')

    fireEvent.change(rows, { target: { value: '4' } })
    expect(within(dialog).getByText(/行数需为 5–24 的整数/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '开始游戏' })).toBeDisabled()

    fireEvent.change(rows, { target: { value: '5' } })
    fireEvent.change(within(dialog).getByLabelText('列数'), { target: { value: '5' } })
    fireEvent.change(within(dialog).getByLabelText('雷数'), { target: { value: '17' } })
    expect(within(dialog).getByText(/雷数需为 1–16 的整数/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '开始游戏' })).toBeDisabled()
  })

  it('自定义最大雷数棋盘首击即胜利并展示结果浮层', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: /^自定义/ }))
    const dialog = screen.getByRole('dialog', { name: '自定义棋盘' })

    fireEvent.change(within(dialog).getByLabelText('行数'), { target: { value: '5' } })
    fireEvent.change(within(dialog).getByLabelText('列数'), { target: { value: '5' } })
    fireEvent.change(within(dialog).getByLabelText('雷数'), { target: { value: '16' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '开始游戏' }))

    expect(screen.queryByRole('dialog', { name: '自定义棋盘' })).not.toBeInTheDocument()
    expect(getCells()).toHaveLength(25)
    expect(getMetric(/剩余雷数 16/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^自定义/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(getCells()[12]!, { detail: 1 })

    const result = screen.getByRole('dialog', { name: '扫雷成功' })
    expect(result).toBeInTheDocument()
    expect(within(result).getByText('扫雷成功')).toBeInTheDocument()
    expect(within(result).getByRole('button', { name: '再来一局' })).toBeInTheDocument()
    expect(within(result).getByRole('button', { name: '查看棋盘' })).toBeInTheDocument()
  })

  it('结果浮层可关闭并保留终局棋盘', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: /^自定义/ }))
    const dialog = screen.getByRole('dialog', { name: '自定义棋盘' })
    fireEvent.change(within(dialog).getByLabelText('行数'), { target: { value: '5' } })
    fireEvent.change(within(dialog).getByLabelText('列数'), { target: { value: '5' } })
    fireEvent.change(within(dialog).getByLabelText('雷数'), { target: { value: '16' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '开始游戏' }))

    fireEvent.click(getCells()[12]!, { detail: 1 })
    fireEvent.click(screen.getByRole('button', { name: '查看棋盘' }))
    expect(screen.queryByRole('dialog', { name: '扫雷成功' })).not.toBeInTheDocument()
    expect(getMetric(/剩余雷数 0/)).toBeInTheDocument()
  })
})


describe('v2 导航与登录守卫', () => {
  it('未登录访问历史页会跳转到登录页', async () => {
    renderApp({ route: '/history' })
    expect(await screen.findByRole('heading', { name: '欢迎回来' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: '登录表单' })).toBeInTheDocument()
  })

  it('切换页面不会丢失当前对局', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ difficulty: 'beginner', items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )

    renderApp()
    fireEvent.click(getCells()[40]!, { detail: 1 })
    const revealedName = getCells()[40]!.getAttribute('aria-label')
    expect(revealedName).toMatch(/，(空白|数字 \d)$/)

    fireEvent.click(screen.getByRole('link', { name: '排行榜' }))
    expect(await screen.findByRole('heading', { name: '全服排行榜' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: '游戏' }))
    expect(getCells()[40]!.getAttribute('aria-label')).toBe(revealedName)
  })
})
