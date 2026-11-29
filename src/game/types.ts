/** 领域类型：不依赖 React / DOM / 存储层。 */

export const DIFFICULTIES = ['beginner', 'intermediate', 'expert', 'custom'] as const

export type Difficulty = (typeof DIFFICULTIES)[number]
export type PresetDifficulty = Exclude<Difficulty, 'custom'>

export interface BoardConfig {
  /** 行数 */
  rows: number
  /** 列数 */
  cols: number
  /** 雷数 */
  mines: number
}

export type CellState = 'hidden' | 'revealed' | 'flagged' | 'question'

export type GameStatus = 'ready' | 'playing' | 'won' | 'lost'

export interface Cell {
  mine: boolean
  /** 相邻雷数 0–8，首击布雷后计算 */
  adjacent: number
  state: CellState
}

export interface GameState {
  config: BoardConfig
  /** 行优先一维数组，长度 rows * cols */
  cells: Cell[]
  status: GameStatus
  /** 是否已完成首击布雷 */
  minesPlaced: boolean
  /** 踩中的雷下标，仅失败态有值 */
  explodedIndex: number | null
  /** 用时（秒） */
  elapsed: number
  /** 旗帜数，用于计算剩余雷数 */
  flagCount: number
}

/** 可注入随机源：返回 [0, 1) 的浮点数。 */
export type Rng = () => number

export interface Settings {
  difficulty: Difficulty
  custom: BoardConfig
}

/** 各难度最佳用时（秒）。 */
export type BestTimes = Partial<Record<Difficulty, number>>
