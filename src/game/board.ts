import { defaultRng, sampleIndices } from './random'
import type { BoardConfig, Cell, CellState, GameState, Rng } from './types'

export function cellCount(config: BoardConfig): number {
  return config.rows * config.cols
}

export function isValidIndex(config: BoardConfig, index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < cellCount(config)
}

/** 返回相邻 8 格的下标（行优先，边界安全）。 */
export function neighborsOf(config: BoardConfig, index: number): number[] {
  if (!isValidIndex(config, index)) return []
  const row = Math.floor(index / config.cols)
  const col = index % config.cols
  const result: number[] = []
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue
      const r = row + dr
      const c = col + dc
      if (r >= 0 && r < config.rows && c >= 0 && c < config.cols) {
        result.push(r * config.cols + c)
      }
    }
  }
  return result
}

export function coordsOf(config: BoardConfig, index: number): { row: number; col: number } {
  return { row: Math.floor(index / config.cols), col: index % config.cols }
}

function emptyCell(): Cell {
  return { mine: false, adjacent: 0, state: 'hidden' }
}

export function createGameState(config: BoardConfig): GameState {
  const total = cellCount(config)
  return {
    config: { ...config },
    cells: Array.from({ length: total }, emptyCell),
    status: 'ready',
    minesPlaced: false,
    explodedIndex: null,
    elapsed: 0,
    flagCount: 0,
  }
}

export function countFlags(cells: readonly Cell[]): number {
  let count = 0
  for (const cell of cells) {
    if (cell.state === 'flagged') count += 1
  }
  return count
}

export function remainingMines(state: GameState): number {
  return state.config.mines - state.flagCount
}

export function isTerminal(state: GameState): boolean {
  return state.status === 'won' || state.status === 'lost'
}

/** 首击布雷：点击格及其相邻格排除，返回新状态并进入 playing。 */
export function placeMines(state: GameState, firstIndex: number, rng: Rng = defaultRng): GameState {
  if (!isValidIndex(state.config, firstIndex)) return state

  const { config } = state
  const total = cellCount(config)
  const cells = state.cells.map((cell) => ({ ...cell, mine: false, adjacent: 0 }))

  const safe = new Set<number>([firstIndex, ...neighborsOf(config, firstIndex)])
  const preferredPool: number[] = []
  for (let i = 0; i < total; i += 1) {
    if (!safe.has(i)) preferredPool.push(i)
  }

  const wanted = Math.min(config.mines, total - 1)

  let chosen: number[]
  if (preferredPool.length >= wanted) {
    chosen = sampleIndices(preferredPool, wanted, rng)
  } else {
    // 防御非法配置：至少保证首击格安全。
    const fallbackPool: number[] = []
    for (let i = 0; i < total; i += 1) {
      if (i !== firstIndex) fallbackPool.push(i)
    }
    chosen = sampleIndices(fallbackPool, Math.min(wanted, fallbackPool.length), rng)
  }

  for (const index of chosen) {
    const cell = cells[index]
    if (cell) cell.mine = true
  }

  for (let i = 0; i < total; i += 1) {
    const cell = cells[i]
    if (!cell) continue
    if (cell.mine) {
      cell.adjacent = 0
      continue
    }
    let adjacent = 0
    for (const neighbor of neighborsOf(config, i)) {
      if (cells[neighbor]?.mine) adjacent += 1
    }
    cell.adjacent = adjacent
  }

  return {
    ...state,
    cells,
    status: 'playing',
    minesPlaced: true,
    explodedIndex: null,
  }
}

/** 翻开一格：处理首击布雷、失败、泛洪与胜利。 */
export function revealCell(state: GameState, index: number, rng: Rng = defaultRng): GameState {
  if (isTerminal(state) || !isValidIndex(state.config, index)) return state

  const current = state.cells[index]
  if (!current) return state
  // 旗帜格不可翻开；且此操作不应触发布雷或计时。
  if (current.state === 'revealed' || current.state === 'flagged') return state

  let base = state
  if (!base.minesPlaced) {
    base = placeMines(base, index, rng)
  }

  const target = base.cells[index]
  if (!target) return base
  if (target.state === 'revealed' || target.state === 'flagged') return base

  const cells = base.cells.map((cell) => ({ ...cell }))

  if (target.mine) {
    return loseAt(base, cells, index)
  }

  floodReveal(cells, base.config, index)

  const next: GameState = {
    ...base,
    cells,
    flagCount: countFlags(cells),
  }

  if (allSafeRevealed(next)) {
    return winState(next)
  }
  return next
}

function floodReveal(cells: Cell[], config: BoardConfig, start: number): void {
  const stack = [start]
  while (stack.length > 0) {
    const index = stack.pop()
    if (index === undefined) break
    const cell = cells[index]
    if (!cell) continue
    if (cell.state === 'revealed' || cell.state === 'flagged' || cell.mine) continue
    cell.state = 'revealed'
    if (cell.adjacent === 0) {
      for (const neighbor of neighborsOf(config, index)) {
        const neighborCell = cells[neighbor]
        if (!neighborCell) continue
        if (neighborCell.state === 'hidden' || neighborCell.state === 'question') {
          stack.push(neighbor)
        }
      }
    }
  }
}

function loseAt(base: GameState, cells: Cell[], explodedIndex: number): GameState {
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i]
    if (!cell) continue
    if (i === explodedIndex) {
      cell.state = 'revealed'
    } else if (cell.mine && cell.state !== 'flagged') {
      cell.state = 'revealed'
    }
  }
  return {
    ...base,
    cells,
    status: 'lost',
    explodedIndex,
    flagCount: countFlags(cells),
  }
}

function allSafeRevealed(state: GameState): boolean {
  return state.cells.every((cell) => cell.mine || cell.state === 'revealed')
}

function winState(state: GameState): GameState {
  const cells = state.cells.map((cell) => {
    if (cell.mine && cell.state !== 'flagged') {
      return { ...cell, state: 'flagged' as CellState }
    }
    return cell
  })
  return {
    ...state,
    cells,
    status: 'won',
    flagCount: countFlags(cells),
    explodedIndex: null,
  }
}

/** 右键循环：未翻开 → 旗帜 → 问号 → 未翻开。 */
export function cycleMark(state: GameState, index: number): GameState {
  if (isTerminal(state) || !isValidIndex(state.config, index)) return state
  const cell = state.cells[index]
  if (!cell || cell.state === 'revealed') return state

  const order: CellState[] = ['hidden', 'flagged', 'question']
  const nextState = order[(order.indexOf(cell.state) + 1) % order.length]
  const cells = [...state.cells]
  cells[index] = { ...cell, state: nextState ?? 'hidden' }
  return {
    ...state,
    cells,
    flagCount: countFlags(cells),
  }
}

/** 和弦：旗帜数匹配时翻开其余相邻格；踩雷则立即失败并停止。 */
export function chordCell(state: GameState, index: number, rng: Rng = defaultRng): GameState {
  if (state.status !== 'playing' || !state.minesPlaced) return state
  if (!isValidIndex(state.config, index)) return state
  const cell = state.cells[index]
  if (!cell || cell.state !== 'revealed' || cell.adjacent === 0) return state

  const neighbors = neighborsOf(state.config, index)
  const flagCount = neighbors.filter(
    (neighbor) => state.cells[neighbor]?.state === 'flagged',
  ).length
  if (flagCount !== cell.adjacent) return state

  let current = state
  for (const neighbor of neighbors) {
    const neighborCell = current.cells[neighbor]
    if (!neighborCell || neighborCell.state === 'flagged' || neighborCell.state === 'revealed') {
      continue
    }
    current = revealCell(current, neighbor, rng)
    if (current.status === 'lost' || current.status === 'won') break
  }
  return current
}
