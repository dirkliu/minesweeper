import { describe, expect, it } from 'vitest'
import {
  CUSTOM_LIMITS,
  DEFAULT_CUSTOM_CONFIG,
  DEFAULT_SETTINGS,
  DIFFICULTY_LABELS,
  PRESET_CONFIGS,
  describeConfig,
  getConfigFor,
  isDifficulty,
  maxMines,
  normalizeCustomConfig,
  validateCustom,
} from '../game/config'

describe('难度预设', () => {
  it('初/中/高级参数与规范一致', () => {
    expect(PRESET_CONFIGS.beginner).toEqual({ rows: 9, cols: 9, mines: 10 })
    expect(PRESET_CONFIGS.intermediate).toEqual({ rows: 16, cols: 16, mines: 40 })
    expect(PRESET_CONFIGS.expert).toEqual({ rows: 16, cols: 30, mines: 99 })
  })

  it('返回配置副本，不污染预设', () => {
    const config = getConfigFor('beginner')
    config.mines = 99
    expect(PRESET_CONFIGS.beginner.mines).toBe(10)
  })

  it('自定义难度返回自定义参数副本', () => {
    const custom = { rows: 10, cols: 12, mines: 20 }
    const config = getConfigFor('custom', custom)
    expect(config).toEqual(custom)
    expect(config).not.toBe(custom)
  })

  it('提供中文标签', () => {
    expect(DIFFICULTY_LABELS.custom).toBe('自定义')
    expect(DIFFICULTY_LABELS.expert).toBe('高级')
  })

  it('描述包含行、列与雷数', () => {
    expect(describeConfig(PRESET_CONFIGS.beginner)).toBe('9 × 9 · 10 雷')
  })

  it('识别合法难度', () => {
    expect(isDifficulty('beginner')).toBe(true)
    expect(isDifficulty('custom')).toBe(true)
    expect(isDifficulty('hard')).toBe(false)
    expect(isDifficulty(null)).toBe(false)
  })
})

describe('自定义参数校验', () => {
  it('接受边界值与常规值', () => {
    expect(validateCustom({ rows: 5, cols: 5, mines: 1 }).ok).toBe(true)
    expect(validateCustom({ rows: 5, cols: 5, mines: 16 }).ok).toBe(true)
    expect(validateCustom({ rows: 24, cols: 30, mines: 711 }).ok).toBe(true)
    expect(validateCustom(DEFAULT_CUSTOM_CONFIG).ok).toBe(true)
  })

  it('拒绝越界的行数与列数', () => {
    expect(validateCustom({ rows: 4, cols: 9, mines: 10 }).errors.rows).toBeTruthy()
    expect(validateCustom({ rows: 25, cols: 9, mines: 10 }).errors.rows).toBeTruthy()
    expect(validateCustom({ rows: 9, cols: 4, mines: 10 }).errors.cols).toBeTruthy()
    expect(validateCustom({ rows: 9, cols: 31, mines: 10 }).errors.cols).toBeTruthy()
  })

  it('拒绝小数与 NaN', () => {
    expect(validateCustom({ rows: 9.5, cols: 9, mines: 10 }).errors.rows).toBeTruthy()
    expect(validateCustom({ rows: Number.NaN, cols: 9, mines: 10 }).errors.rows).toBeTruthy()
    expect(validateCustom({ rows: 9, cols: 9, mines: 10.5 }).errors.mines).toBeTruthy()
  })

  it('雷数必须为正且不超过首击九宫格上限', () => {
    expect(validateCustom({ rows: 9, cols: 9, mines: 0 }).errors.mines).toBeTruthy()
    expect(validateCustom({ rows: 9, cols: 9, mines: maxMines(9, 9) + 1 }).errors.mines).toBeTruthy()
    expect(maxMines(9, 9)).toBe(72)
    expect(maxMines(5, 5)).toBe(16)
  })

  it('行列非法时也给出雷数提示（防御性）', () => {
    const result = validateCustom({ rows: 2, cols: 2, mines: 0 })
    expect(result.ok).toBe(false)
    expect(Object.keys(result.errors).sort()).toEqual(['cols', 'mines', 'rows'])
  })

  it('边界常量符合规范', () => {
    expect(CUSTOM_LIMITS).toMatchObject({ minRows: 5, maxRows: 24, minCols: 5, maxCols: 30 })
  })

  it('非法行列的雷数上限回退为 1', () => {
    expect(maxMines(Number.NaN, 9)).toBe(1)
    expect(maxMines(9, Number.POSITIVE_INFINITY)).toBe(1)
  })
})

describe('持久化数据归一化', () => {
  it('合法自定义参数原样保留', () => {
    expect(normalizeCustomConfig({ rows: 10, cols: 10, mines: 12 })).toEqual({
      rows: 10,
      cols: 10,
      mines: 12,
    })
  })

  it('非法数据回退默认自定义配置', () => {
    expect(normalizeCustomConfig(null)).toEqual(DEFAULT_CUSTOM_CONFIG)
    expect(normalizeCustomConfig({ rows: 2, cols: 10, mines: 5 })).toEqual(
      DEFAULT_CUSTOM_CONFIG,
    )
    expect(normalizeCustomConfig({ rows: '10', cols: 10, mines: 5 })).toEqual(
      DEFAULT_CUSTOM_CONFIG,
    )
  })

  it('默认设置使用初级与默认自定义参数', () => {
    expect(DEFAULT_SETTINGS.difficulty).toBe('beginner')
    expect(DEFAULT_SETTINGS.custom).toEqual(DEFAULT_CUSTOM_CONFIG)
  })
})
