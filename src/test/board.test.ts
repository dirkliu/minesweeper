import { describe, expect, it } from 'vitest'
import {
  cellCount,
  chordCell,
  countFlags,
  createGameState,
  cycleMark,
  isTerminal,
  neighborsOf,
  placeMines,
  remainingMines,
  revealCell,
} from '../game/board'
import { PRESET_CONFIGS } from '../game/config'
import { createSeededRng } from '../game/random'
import type { BoardConfig, Cell, GameState } from '../game/types'

function stateWithMines(rows: number, cols: number, mineIndices: number[]): GameState {
  const config: BoardConfig = { rows, cols, mines: mineIndices.length }
  const base = createGameState(config)
  const mineSet = new Set(mineIndices)
  const cells: Cell[] = base.cells.map((cell, index) => ({
    ...cell,
    mine: mineSet.has(index),
  }))
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i]!
    if (cell.mine) continue
    cell.adjacent = neighborsOf(config, i).filter((n) => cells[n]?.mine).length
  }
  return { ...base, cells, minesPlaced: true, status: 'playing' }
}

function mineIndices(state: GameState): number[] {
  return state.cells.flatMap((cell, index) => (cell.mine ? [index] : []))
}

describe('createGameState', () => {
  it('按配置生成全部未翻开的棋盘', () => {
    const state = createGameState(PRESET_CONFIGS.beginner)
    expect(state.cells).toHaveLength(81)
    expect(state.status).toBe('ready')
    expect(state.minesPlaced).toBe(false)
    expect(state.flagCount).toBe(0)
    expect(state.elapsed).toBe(0)
    expect(state.cells.every((cell) => cell.state === 'hidden')).toBe(true)
    expect(mineIndices(state)).toHaveLength(0)
  })
})

describe('首击安全与布雷', () => {
  it.each([
    ['中心', PRESET_CONFIGS.beginner, 40],
    ['左上角', PRESET_CONFIGS.beginner, 0],
    ['右上角', PRESET_CONFIGS.beginner, 8],
    ['左下角', PRESET_CONFIGS.beginner, 72],
    ['右下角', PRESET_CONFIGS.beginner, 80],
  ])('%s 首击九宫格无雷，且首击格相邻数为 0', (_name, config, firstIndex) => {
    const state = revealCell(createGameState(config), firstIndex, createSeededRng(2026))
    const safeZone = new Set([firstIndex, ...neighborsOf(config, firstIndex)])
    const mines = mineIndices(state)
    expect(state.minesPlaced).toBe(true)
    expect(state.status).toBe('playing')
    expect(mines).toHaveLength(config.mines)
    for (const index of safeZone) {
      expect(state.cells[index]?.mine).toBe(false)
    }
    expect(state.cells[firstIndex]?.state).toBe('revealed')
    expect(state.cells[firstIndex]?.adjacent).toBe(0)
  })

  it('首击会泛洪展开一片区域', () => {
    const state = revealCell(
      createGameState(PRESET_CONFIGS.beginner),
      40,
      createSeededRng(7),
    )
    const revealed = state.cells.filter((cell) => cell.state === 'revealed')
    expect(revealed.length).toBeGreaterThan(1)
  })

  it('高级棋盘恰好 99 颗雷', () => {
    const state = revealCell(
      createGameState(PRESET_CONFIGS.expert),
      8 * 30 + 15,
      createSeededRng(42),
    )
    expect(mineIndices(state)).toHaveLength(99)
  })

  it('最大雷数自定义棋盘首击也安全', () => {
    const config: BoardConfig = { rows: 5, cols: 5, mines: 16 }
    const state = revealCell(createGameState(config), 0, createSeededRng(99))
    expect(mineIndices(state)).toHaveLength(16)
    for (const index of [0, ...neighborsOf(config, 0)]) {
      expect(state.cells[index]?.mine).toBe(false)
    }
  })

  it('插旗不会触发布雷', () => {
    const state = cycleMark(createGameState(PRESET_CONFIGS.beginner), 10)
    expect(state.minesPlaced).toBe(false)
    expect(state.status).toBe('ready')
  })

  it('首次点击旗帜格不会布雷或翻格', () => {
    const flagged = cycleMark(createGameState(PRESET_CONFIGS.beginner), 10)
    const state = revealCell(flagged, 10, createSeededRng(1))
    expect(state.minesPlaced).toBe(false)
    expect(state.status).toBe('ready')
    expect(state.cells[10]?.state).toBe('flagged')
  })

  it('布雷后保留已有旗帜', () => {
    const flagged = cycleMark(createGameState(PRESET_CONFIGS.beginner), 0)
    const state = revealCell(flagged, 40, createSeededRng(3))
    expect(state.cells[0]?.state).toBe('flagged')
    expect(state.flagCount).toBe(1)
  })

  it('placeMines 可独立调用且雷数准确', () => {
    const state = placeMines(createGameState(PRESET_CONFIGS.beginner), 0, createSeededRng(5))
    expect(state.status).toBe('playing')
    expect(state.minesPlaced).toBe(true)
    expect(mineIndices(state)).toHaveLength(10)
  })
})

describe('翻开与泛洪', () => {
  it('数字格只翻开自身', () => {
    const state = stateWithMines(4, 4, [0])
    const next = revealCell(state, 5)
    expect(next.cells[5]?.state).toBe('revealed')
    expect(next.cells[5]?.adjacent).toBe(1)
    expect(next.cells.filter((cell) => cell.state === 'revealed')).toHaveLength(1)
  })

  it('0 格泛洪翻开连通安全区并自动获胜', () => {
    const state = stateWithMines(5, 5, [24])
    const next = revealCell(state, 0)
    expect(next.cells[0]?.state).toBe('revealed')
    expect(next.cells.filter((cell) => cell.state === 'revealed')).toHaveLength(24)
    expect(next.status).toBe('won')
    expect(next.cells[24]?.state).toBe('flagged')
    expect(next.flagCount).toBe(1)
  })

  it('泛洪不会翻开旗帜格，但会翻开问号格', () => {
    const state = stateWithMines(5, 5, [24])
    const flagged = cycleMark(state, 6)
    const withQuestion = cycleMark(cycleMark(flagged, 7), 7)
    const next = revealCell(withQuestion, 0)
    expect(next.cells[6]?.state).toBe('flagged')
    expect(next.cells[7]?.state).toBe('revealed')
  })

  it('点击已翻开格不改变状态', () => {
    const state = stateWithMines(4, 4, [0])
    const revealed = revealCell(state, 5)
    expect(revealCell(revealed, 5)).toBe(revealed)
  })

  it('无效下标不改变状态', () => {
    const state = stateWithMines(4, 4, [0])
    expect(revealCell(state, -1)).toBe(state)
    expect(revealCell(state, cellCount(state.config))).toBe(state)
  })
})

describe('失败与胜利', () => {
  it('踩雷立即失败，揭示所有雷并记录爆炸点', () => {
    const state = stateWithMines(4, 4, [0, 15])
    const next = revealCell(state, 15)
    expect(next.status).toBe('lost')
    expect(next.explodedIndex).toBe(15)
    expect(next.cells[15]?.state).toBe('revealed')
    expect(next.cells[0]?.state).toBe('revealed')
  })

  it('失败时保留正确旗帜，错误旗帜仍为 flagged', () => {
    const state = stateWithMines(4, 4, [0, 15])
    const flaggedMine = cycleMark(state, 0)
    const wrongFlag = cycleMark(flaggedMine, 1)
    const next = revealCell(wrongFlag, 15)
    expect(next.status).toBe('lost')
    expect(next.cells[0]?.state).toBe('flagged')
    expect(next.cells[1]?.state).toBe('flagged')
    expect(next.flagCount).toBe(2)
  })

  it('所有非雷格翻开后胜利，未标雷自动加旗', () => {
    const state = stateWithMines(3, 3, [0])
    let current = state
    for (const index of [4, 5, 6, 7, 8]) {
      current = revealCell(current, index)
    }
    // 1/2/3 是数字格，需要逐个点开
    current = revealCell(current, 1)
    current = revealCell(current, 2)
    current = revealCell(current, 3)
    expect(current.status).toBe('won')
    expect(current.cells[0]?.state).toBe('flagged')
    expect(current.flagCount).toBe(1)
    expect(isTerminal(current)).toBe(true)
  })

  it('终局后翻开与标旗均被锁定', () => {
    const state = stateWithMines(4, 4, [0])
    const lost = revealCell(state, 0)
    expect(revealCell(lost, 15)).toBe(lost)
    expect(cycleMark(lost, 15)).toBe(lost)

    const won = revealCell(stateWithMines(2, 2, [0]), 1)
    const winBoard = revealCell(revealCell(won, 2), 3)
    expect(winBoard.status).toBe('won')
    expect(revealCell(winBoard, 0)).toBe(winBoard)
    expect(cycleMark(winBoard, 0)).toBe(winBoard)
  })
})

describe('标旗与计数', () => {
  it('未翻开 → 旗帜 → 问号 → 未翻开 循环', () => {
    let state = createGameState(PRESET_CONFIGS.beginner)
    state = cycleMark(state, 0)
    expect(state.cells[0]?.state).toBe('flagged')
    expect(state.flagCount).toBe(1)
    state = cycleMark(state, 0)
    expect(state.cells[0]?.state).toBe('question')
    expect(state.flagCount).toBe(0)
    state = cycleMark(state, 0)
    expect(state.cells[0]?.state).toBe('hidden')
    expect(state.flagCount).toBe(0)
  })

  it('已翻开格不可标旗', () => {
    const state = revealCell(stateWithMines(4, 4, [0]), 5)
    expect(cycleMark(state, 5)).toBe(state)
  })

  it('剩余雷数可为负', () => {
    let state = createGameState(PRESET_CONFIGS.beginner)
    for (let i = 0; i < 11; i += 1) {
      state = cycleMark(state, i)
    }
    expect(state.flagCount).toBe(11)
    expect(remainingMines(state)).toBe(-1)
    expect(countFlags(state.cells)).toBe(11)
  })

  it('问号不阻止左键翻开', () => {
    let state = stateWithMines(4, 4, [0])
    state = cycleMark(state, 5)
    state = cycleMark(state, 5)
    expect(state.cells[5]?.state).toBe('question')
    const next = revealCell(state, 5)
    expect(next.cells[5]?.state).toBe('revealed')
  })
})

describe('边界与防御性分支', () => {
  it('雷数超过可用格时降级为「仅首击格安全」', () => {
    const config: BoardConfig = { rows: 3, cols: 3, mines: 9 }
    const state = placeMines(createGameState(config), 4, createSeededRng(1))
    expect(mineIndices(state)).toHaveLength(8)
    expect(state.cells[4]?.mine).toBe(false)
  })

  it('placeMines 对非法首击下标无操作', () => {
    const state = createGameState(PRESET_CONFIGS.beginner)
    expect(placeMines(state, -1)).toBe(state)
    expect(placeMines(state, 81)).toBe(state)
  })

  it('neighborsOf 对非法下标返回空数组', () => {
    expect(neighborsOf(PRESET_CONFIGS.beginner, -1)).toEqual([])
    expect(neighborsOf(PRESET_CONFIGS.beginner, 81)).toEqual([])
  })

  it('标旗对越界下标无操作', () => {
    const state = createGameState(PRESET_CONFIGS.beginner)
    expect(cycleMark(state, -1)).toBe(state)
    expect(cycleMark(state, 81)).toBe(state)
  })

  it('未开始或越界时和弦无操作', () => {
    const ready = createGameState(PRESET_CONFIGS.beginner)
    expect(chordCell(ready, 40)).toBe(ready)
    const playing = stateWithMines(4, 4, [0])
    expect(chordCell(playing, -1)).toBe(playing)
    expect(chordCell(playing, 16)).toBe(playing)
  })

  it('旗帜数多于数字时和弦无操作', () => {
    const state = stateWithMines(3, 3, [0])
    let current = revealCell(state, 4)
    current = cycleMark(current, 0)
    current = cycleMark(current, 1)
    expect(chordCell(current, 4)).toBe(current)
  })

  it('无雷棋盘首击直接胜利', () => {
    const state = createGameState({ rows: 3, cols: 3, mines: 0 })
    const next = revealCell(state, 4)
    expect(next.status).toBe('won')
    expect(next.flagCount).toBe(0)
  })
})

describe('和弦', () => {
  it('旗帜数不匹配时无效果', () => {
    const state = stateWithMines(3, 3, [0])
    const revealed = revealCell(state, 4)
    expect(chordCell(revealed, 4)).toBe(revealed)
  })

  it('旗帜数匹配时翻开其余相邻格', () => {
    const state = stateWithMines(3, 3, [0])
    const flagged = cycleMark(state, 0)
    const revealed = revealCell(flagged, 4)
    const next = chordCell(revealed, 4)
    expect(next.cells[1]?.state).toBe('revealed')
    expect(next.cells[3]?.state).toBe('revealed')
    expect(next.cells[0]?.state).toBe('flagged')
  })

  it('问号格会被和弦翻开', () => {
    const state = stateWithMines(3, 3, [0])
    const flagged = cycleMark(state, 0)
    const questioned = cycleMark(cycleMark(flagged, 1), 1)
    const revealed = revealCell(questioned, 4)
    const next = chordCell(revealed, 4)
    expect(next.cells[1]?.state).toBe('revealed')
  })

  it('错误旗帜导致和弦踩雷并立即失败', () => {
    const state = stateWithMines(3, 3, [8])
    const flagged = cycleMark(state, 0)
    const revealed = revealCell(flagged, 4)
    expect(revealed.cells[4]?.adjacent).toBe(1)
    const next = chordCell(revealed, 4)
    expect(next.status).toBe('lost')
    expect(next.explodedIndex).toBe(8)
  })

  it('和弦在胜利后立即停止并保持胜利状态', () => {
    const state = stateWithMines(2, 2, [0])
    const flagged = cycleMark(state, 0)
    // 翻开 1（数字 1），和弦展开 2、3，恰好翻开所有安全格
    const revealed = revealCell(flagged, 1)
    const next = chordCell(revealed, 1)
    expect(next.status).toBe('won')
    expect(next.flagCount).toBe(1)
  })

  it('非数字格 / 未翻开格 / 终局后不触发和弦', () => {
    const state = stateWithMines(4, 4, [0])
    expect(chordCell(state, 5)).toBe(state)
    const revealed = revealCell(state, 5)
    expect(chordCell(revealed, 5)).toBe(revealed)
    const lost = revealCell(revealed, 0)
    expect(chordCell(lost, 5)).toBe(lost)
  })
})
