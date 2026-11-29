import type { BoardConfig, Difficulty, PresetDifficulty, Settings } from './types'

export { DIFFICULTIES } from './types'

export const PRESET_CONFIGS: Record<PresetDifficulty, BoardConfig> = {
  beginner: { rows: 9, cols: 9, mines: 10 },
  intermediate: { rows: 16, cols: 16, mines: 40 },
  expert: { rows: 16, cols: 30, mines: 99 },
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: '初级',
  intermediate: '中级',
  expert: '高级',
  custom: '自定义',
}

export const DIFFICULTY_ORDER: Difficulty[] = [
  'beginner',
  'intermediate',
  'expert',
  'custom',
]

export const CUSTOM_LIMITS = {
  minRows: 5,
  maxRows: 24,
  minCols: 5,
  maxCols: 30,
  minMines: 1,
} as const

export const DEFAULT_CUSTOM_CONFIG: BoardConfig = { rows: 12, cols: 12, mines: 24 }

export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'beginner',
  custom: { ...DEFAULT_CUSTOM_CONFIG },
}

export const MAX_TIME = 999

export function maxMines(rows: number, cols: number): number {
  if (!Number.isFinite(rows) || !Number.isFinite(cols)) return CUSTOM_LIMITS.minMines
  return Math.max(CUSTOM_LIMITS.minMines, Math.floor(rows) * Math.floor(cols) - 9)
}

export function isPresetDifficulty(value: unknown): value is PresetDifficulty {
  return value === 'beginner' || value === 'intermediate' || value === 'expert'
}

export function isDifficulty(value: unknown): value is Difficulty {
  return isPresetDifficulty(value) || value === 'custom'
}

export function getConfigFor(
  difficulty: Difficulty,
  custom: BoardConfig = DEFAULT_CUSTOM_CONFIG,
): BoardConfig {
  if (isPresetDifficulty(difficulty)) {
    return { ...PRESET_CONFIGS[difficulty] }
  }
  return { ...custom }
}

export function describeConfig(config: BoardConfig): string {
  return `${config.rows} × ${config.cols} · ${config.mines} 雷`
}

export interface CustomValidation {
  ok: boolean
  errors: Partial<Record<keyof BoardConfig, string>>
}

/** 校验自定义参数；对 NaN / 小数 / 越界给出中文提示。 */
export function validateCustom(config: BoardConfig): CustomValidation {
  const errors: CustomValidation['errors'] = {}
  const { rows, cols, mines } = config

  if (!Number.isInteger(rows) || rows < CUSTOM_LIMITS.minRows || rows > CUSTOM_LIMITS.maxRows) {
    errors.rows = `行数需为 ${CUSTOM_LIMITS.minRows}–${CUSTOM_LIMITS.maxRows} 的整数`
  }
  if (!Number.isInteger(cols) || cols < CUSTOM_LIMITS.minCols || cols > CUSTOM_LIMITS.maxCols) {
    errors.cols = `列数需为 ${CUSTOM_LIMITS.minCols}–${CUSTOM_LIMITS.maxCols} 的整数`
  }

  const rowsValid = errors.rows === undefined
  const colsValid = errors.cols === undefined
  if (rowsValid && colsValid) {
    const limit = maxMines(rows, cols)
    if (!Number.isInteger(mines) || mines < CUSTOM_LIMITS.minMines || mines > limit) {
      errors.mines = `雷数需为 ${CUSTOM_LIMITS.minMines}–${limit} 的整数（至少留出首击九宫格）`
    }
  } else if (!Number.isInteger(mines) || mines < CUSTOM_LIMITS.minMines) {
    errors.mines = '雷数需为正整数'
  }

  return { ok: Object.keys(errors).length === 0, errors }
}

/** 读取持久化数据时的严格归一化：结构或数值不合法则回退默认自定义配置。 */
export function normalizeCustomConfig(value: unknown): BoardConfig {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_CUSTOM_CONFIG }
  const candidate = value as Record<string, unknown>
  const rows = candidate.rows
  const cols = candidate.cols
  const mines = candidate.mines
  if (typeof rows !== 'number' || typeof cols !== 'number' || typeof mines !== 'number') {
    return { ...DEFAULT_CUSTOM_CONFIG }
  }
  const config: BoardConfig = { rows, cols, mines }
  return validateCustom(config).ok ? config : { ...DEFAULT_CUSTOM_CONFIG }
}
