import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGameState } from '../game/board'
import type { Cell, GameState } from '../game/types'
import { ResultOverlay } from '../components/ResultOverlay'

afterEach(() => {
  cleanup()
})

function lostState(): GameState {
  const base = createGameState({ rows: 5, cols: 5, mines: 3 })
  const cells: Cell[] = base.cells.map((cell, index) => {
    if (index === 0) return { ...cell, mine: true, adjacent: 0, state: 'revealed' }
    if (index === 1) return { ...cell, state: 'flagged' }
    return cell
  })
  return {
    ...base,
    cells,
    status: 'lost',
    minesPlaced: true,
    explodedIndex: 0,
    elapsed: 42,
    flagCount: 1,
  }
}

describe('ResultOverlay', () => {
  it('失败时展示错误旗帜、用时、难度与最佳成绩', () => {
    const onRestart = vi.fn()
    const onDismiss = vi.fn()
    render(
      <ResultOverlay
        state={lostState()}
        difficulty="beginner"
        bestTime={30}
        isNewRecord={false}
        onRestart={onRestart}
        onDismiss={onDismiss}
      />,
    )

    const dialog = screen.getByRole('dialog', { name: '踩到地雷了' })
    expect(within(dialog).getByText(/1 面旗帜插错了位置/)).toBeInTheDocument()
    expect(within(dialog).getByText('042')).toBeInTheDocument()
    expect(within(dialog).getByText('初级')).toBeInTheDocument()
    expect(within(dialog).getByText('030')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: '再来一局' }))
    expect(onRestart).toHaveBeenCalledTimes(1)
    fireEvent.click(within(dialog).getByRole('button', { name: '查看棋盘' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('胜利且破纪录时展示新纪录徽章', () => {
    const state: GameState = {
      ...createGameState({ rows: 9, cols: 9, mines: 10 }),
      status: 'won',
      elapsed: 18,
      flagCount: 10,
    }
    render(
      <ResultOverlay
        state={state}
        difficulty="expert"
        bestTime={20}
        isNewRecord
        onRestart={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )

    const dialog = screen.getByRole('dialog', { name: '扫雷成功' })
    expect(within(dialog).getByText(/新纪录/)).toBeInTheDocument()
    expect(within(dialog).getByText('018')).toBeInTheDocument()
    expect(within(dialog).getByText('高级')).toBeInTheDocument()
    expect(within(dialog).getByText('020')).toBeInTheDocument()
  })

  it('按 Esc 关闭结果浮层', () => {
    const onDismiss = vi.fn()
    render(
      <ResultOverlay
        state={lostState()}
        difficulty="beginner"
        bestTime={undefined}
        isNewRecord={false}
        onRestart={vi.fn()}
        onDismiss={onDismiss}
      />,
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
