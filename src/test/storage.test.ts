import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CUSTOM_CONFIG, DEFAULT_SETTINGS } from '../game/config'
import {
  STORAGE_KEYS,
  clearBestTime,
  isKnownDifficulty,
  loadBestTimes,
  loadSettings,
  recordBestTime,
  sanitizeBestTimes,
  sanitizeSettings,
  saveBestTimes,
  saveSettings,
} from '../storage'

beforeEach(() => {
  window.localStorage.clear()
})

describe('设置持久化', () => {
  it('无记录时返回默认设置', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('保存后可完整读回', () => {
    const settings = { difficulty: 'expert' as const, custom: { rows: 10, cols: 11, mines: 12 } }
    saveSettings(settings)
    expect(loadSettings()).toEqual(settings)
  })

  it('损坏的 JSON 回退默认且不抛错', () => {
    window.localStorage.setItem(STORAGE_KEYS.settings, '{broken json')
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
    expect(() => loadSettings()).not.toThrow()
  })

  it('非法难度回退默认，合法字段尽量保留', () => {
    const settings = sanitizeSettings({
      difficulty: 'nightmare',
      custom: { rows: 10, cols: 10, mines: 20 },
    })
    expect(settings.difficulty).toBe('beginner')
    expect(settings.custom).toEqual({ rows: 10, cols: 10, mines: 20 })
  })

  it('非法自定义参数回退默认', () => {
    expect(sanitizeSettings({ difficulty: 'custom', custom: { rows: 2, cols: 2, mines: 1 } })).toEqual({
      difficulty: 'custom',
      custom: DEFAULT_CUSTOM_CONFIG,
    })
  })

  it('setItem 抛错时静默降级', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow()
  })

  it('getItem 抛错时返回默认设置', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })
})

describe('最佳成绩持久化', () => {
  it('无记录时为空对象', () => {
    expect(loadBestTimes()).toEqual({})
  })

  it('保存后可读回，并过滤非法值', () => {
    saveBestTimes({ beginner: 23, intermediate: 140, expert: 300, custom: 12 })
    expect(loadBestTimes()).toEqual({
      beginner: 23,
      intermediate: 140,
      expert: 300,
      custom: 12,
    })

    window.localStorage.setItem(
      STORAGE_KEYS.best,
      JSON.stringify({ beginner: 0, intermediate: -3, expert: 1000, custom: 12.5 }),
    )
    expect(loadBestTimes()).toEqual({})
  })

  it('损坏的 JSON 返回空对象', () => {
    window.localStorage.setItem(STORAGE_KEYS.best, 'not-json')
    expect(loadBestTimes()).toEqual({})
  })

  it('成绩只接受 1–999 的整数', () => {
    expect(sanitizeBestTimes({ beginner: 1, intermediate: 999 })).toEqual({
      beginner: 1,
      intermediate: 999,
    })
    expect(sanitizeBestTimes({ beginner: 0, intermediate: 1000, expert: 1.5 })).toEqual({})
    expect(sanitizeBestTimes(null)).toEqual({})
  })

  it('仅在成绩提升时返回新对象', () => {
    const initial = { beginner: 30 }
    expect(recordBestTime(initial, 'beginner', 31)).toBe(initial)
    expect(recordBestTime(initial, 'beginner', 30)).toBe(initial)
    expect(recordBestTime(initial, 'beginner', 25)).toEqual({ beginner: 25 })
    expect(recordBestTime(initial, 'beginner', 0)).toBe(initial)
    expect(recordBestTime(initial, 'beginner', 1000)).toBe(initial)
    expect(recordBestTime({}, 'expert', 120)).toEqual({ expert: 120 })
  })

  it('清除指定难度记录且不修改原对象', () => {
    const initial = { beginner: 10, expert: 100 }
    const next = clearBestTime(initial, 'beginner')
    expect(next).toEqual({ expert: 100 })
    expect(initial).toEqual({ beginner: 10, expert: 100 })
    expect(clearBestTime(initial, 'custom')).toBe(initial)
  })
})

describe('难度识别', () => {
  it('只接受四个已知难度', () => {
    expect(isKnownDifficulty('beginner')).toBe(true)
    expect(isKnownDifficulty('custom')).toBe(true)
    expect(isKnownDifficulty('unknown')).toBe(false)
    expect(isKnownDifficulty(1)).toBe(false)
  })
})
