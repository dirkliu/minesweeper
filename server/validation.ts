import { isDifficulty, isPresetDifficulty } from '../shared/api-types'
import type { ApiBoardConfig, Difficulty, PresetDifficulty } from '../shared/api-types'
import { badRequest } from './errors'

export interface ParsedCredentials {
  username: string
  usernameKey: string
  password: string
}

export interface ParsedRecordInput {
  clientGameId: string
  difficulty: Difficulty
  seconds: number
  config: ApiBoardConfig | null
}

export interface ParsedHistoryQuery {
  difficulty: Difficulty
  limit: number
  offset: number
}

export interface ParsedLeaderboardQuery {
  difficulty: PresetDifficulty
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function parseCredentials(body: unknown): ParsedCredentials {
  const record = asObject(body)
  if (!record) throw badRequest('请求内容格式不正确')

  const rawUsername = record.username
  if (typeof rawUsername !== 'string') throw badRequest('请输入用户名', 'INVALID_USERNAME')

  const username = rawUsername.normalize('NFKC').trim()
  const length = [...username].length
  if (length < 2 || length > 20) {
    throw badRequest('用户名需为 2–20 个字符', 'INVALID_USERNAME')
  }
  if (!/^[\p{L}\p{N}_-]+$/u.test(username)) {
    throw badRequest('用户名只能包含中文、字母、数字、下划线或连字符', 'INVALID_USERNAME')
  }

  const rawPassword = record.password
  if (typeof rawPassword !== 'string') throw badRequest('请输入密码', 'INVALID_PASSWORD')
  if (rawPassword.length < 8 || rawPassword.length > 72) {
    throw badRequest('密码需为 8–72 个字符', 'INVALID_PASSWORD')
  }

  return {
    username,
    usernameKey: username.toLowerCase(),
    password: rawPassword,
  }
}

function parseClientGameId(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(value)) {
    throw badRequest('对局标识不合法', 'INVALID_GAME_ID')
  }
  return value
}

export function validateConfig(value: unknown): ApiBoardConfig {
  const record = asObject(value)
  if (!record) throw badRequest('自定义棋盘参数不合法', 'INVALID_CONFIG')

  const rows = record.rows
  const cols = record.cols
  const mines = record.mines
  if (
    typeof rows !== 'number' ||
    typeof cols !== 'number' ||
    typeof mines !== 'number' ||
    !Number.isInteger(rows) ||
    !Number.isInteger(cols) ||
    !Number.isInteger(mines)
  ) {
    throw badRequest('自定义棋盘参数必须为整数', 'INVALID_CONFIG')
  }
  if (rows < 5 || rows > 24 || cols < 5 || cols > 30) {
    throw badRequest('自定义行列数超出允许范围', 'INVALID_CONFIG')
  }
  const maxMines = rows * cols - 9
  if (mines < 1 || mines > maxMines) {
    throw badRequest(`自定义雷数需为 1–${Math.max(1, maxMines)}`, 'INVALID_CONFIG')
  }
  return { rows, cols, mines }
}

export function parseRecordBody(body: unknown): ParsedRecordInput {
  const record = asObject(body)
  if (!record) throw badRequest('请求内容格式不正确')

  const clientGameId = parseClientGameId(record.clientGameId)
  const difficulty = record.difficulty
  if (!isDifficulty(difficulty)) {
    throw badRequest('难度参数不合法', 'INVALID_DIFFICULTY')
  }

  const seconds = record.seconds
  if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 0 || seconds > 999) {
    throw badRequest('用时需为 0–999 秒的整数', 'INVALID_SECONDS')
  }
  if (difficulty !== 'custom' && seconds < 1) {
    throw badRequest('预设难度的用时需大于 0 秒', 'INVALID_SECONDS')
  }

  const config =
    difficulty === 'custom'
      ? validateConfig(record.config)
      : null

  return { clientGameId, difficulty, seconds, config }
}

function parseQueryObject(query: unknown): Record<string, unknown> {
  return asObject(query) ?? {}
}

function parseIntInRange(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
  name: string,
): number {
  if (value === undefined || value === '') return fallback
  const parsed = typeof value === 'string' ? Number(value) : value
  if (typeof parsed !== 'number' || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw badRequest(`${name}参数不合法`, 'INVALID_QUERY')
  }
  return parsed
}

export function parseHistoryQuery(query: unknown): ParsedHistoryQuery {
  const record = parseQueryObject(query)
  const rawDifficulty = record.difficulty ?? 'beginner'
  if (!isDifficulty(rawDifficulty)) {
    throw badRequest('难度参数不合法', 'INVALID_DIFFICULTY')
  }
  return {
    difficulty: rawDifficulty,
    limit: parseIntInRange(record.limit, 50, 1, 100, 'limit'),
    offset: parseIntInRange(record.offset, 0, 0, 1_000_000, 'offset'),
  }
}

export function parseLeaderboardQuery(query: unknown): ParsedLeaderboardQuery {
  const record = parseQueryObject(query)
  const rawDifficulty = record.difficulty ?? 'beginner'
  if (!isPresetDifficulty(rawDifficulty)) {
    throw badRequest('排行榜仅支持初级、中级、高级', 'INVALID_DIFFICULTY')
  }
  return { difficulty: rawDifficulty }
}
