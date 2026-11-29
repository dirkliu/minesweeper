import {
  DEFAULT_SETTINGS,
  DIFFICULTIES,
  isDifficulty,
  normalizeCustomConfig,
} from './game/config'
import type { BestTimes, Difficulty, Settings } from './game/types'

const PREFIX = 'minesweeper:v1:'

export const STORAGE_KEYS = {
  settings: `${PREFIX}settings`,
  best: `${PREFIX}best`,
} as const

const DIFFICULTY_SET = new Set<string>(DIFFICULTIES)

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null
    return window.localStorage
  } catch {
    return null
  }
}

function readJSON(key: string): unknown {
  const storage = getStorage()
  if (!storage) return undefined
  try {
    const raw = storage.getItem(key)
    if (raw === null) return undefined
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

function writeJSON(key: string, value: unknown): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    // 隐私模式 / 配额不足时静默降级，不阻断游戏。
  }
}

export function sanitizeSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null) return structuredClone(DEFAULT_SETTINGS)
  const record = value as Record<string, unknown>
  const difficulty = isDifficulty(record.difficulty) ? record.difficulty : DEFAULT_SETTINGS.difficulty
  return {
    difficulty,
    custom: normalizeCustomConfig(record.custom),
  }
}

export function sanitizeBestTimes(value: unknown): BestTimes {
  if (typeof value !== 'object' || value === null) return {}
  const record = value as Record<string, unknown>
  const result: BestTimes = {}
  for (const difficulty of DIFFICULTIES) {
    const time = record[difficulty]
    if (typeof time === 'number' && Number.isInteger(time) && time >= 1 && time <= 999) {
      result[difficulty] = time
    }
  }
  return result
}

export function loadSettings(): Settings {
  return sanitizeSettings(readJSON(STORAGE_KEYS.settings))
}

export function saveSettings(settings: Settings): void {
  writeJSON(STORAGE_KEYS.settings, settings)
}

export function loadBestTimes(): BestTimes {
  return sanitizeBestTimes(readJSON(STORAGE_KEYS.best))
}

export function saveBestTimes(bestTimes: BestTimes): void {
  writeJSON(STORAGE_KEYS.best, bestTimes)
}

/** 返回新的最佳成绩对象；成绩未提升时原样返回。 */
export function recordBestTime(
  bestTimes: BestTimes,
  difficulty: Difficulty,
  seconds: number,
): BestTimes {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 999) return bestTimes
  const previous = bestTimes[difficulty]
  if (previous !== undefined && previous <= seconds) return bestTimes
  return { ...bestTimes, [difficulty]: seconds }
}

export function clearBestTime(bestTimes: BestTimes, difficulty: Difficulty): BestTimes {
  if (bestTimes[difficulty] === undefined) return bestTimes
  const next = { ...bestTimes }
  delete next[difficulty]
  return next
}

export function isKnownDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && DIFFICULTY_SET.has(value)
}
