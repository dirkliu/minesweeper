/**
 * 前后端共享的 API DTO 类型（仅类型与常量，不含运行时依赖）。
 * 游戏引擎的 Difficulty 与此处的联合类型保持一致。
 */

export const DIFFICULTIES = ['beginner', 'intermediate', 'expert', 'custom'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

export const PRESET_DIFFICULTIES = ['beginner', 'intermediate', 'expert'] as const
export type PresetDifficulty = (typeof PRESET_DIFFICULTIES)[number]

export interface ApiBoardConfig {
  rows: number
  cols: number
  mines: number
}

export interface PublicUser {
  id: number
  username: string
  createdAt: string
}

export interface AuthResponse {
  user: PublicUser
}

export interface MeResponse {
  user: PublicUser | null
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}

export interface RecordPayload {
  clientGameId: string
  difficulty: Difficulty
  seconds: number
  config?: ApiBoardConfig
}

export interface GameRecordDto {
  id: number
  difficulty: Difficulty
  seconds: number
  config: ApiBoardConfig | null
  completedAt: string
}

export interface RecordResponse {
  record: GameRecordDto
  created: boolean
}

export interface HistoryResponse {
  items: GameRecordDto[]
  total: number
  limit: number
  offset: number
}

export interface LeaderboardEntry {
  rank: number
  username: string
  seconds: number
  completedAt: string
}

export interface LeaderboardResponse {
  difficulty: PresetDifficulty
  items: LeaderboardEntry[]
}

export interface HealthResponse {
  ok: true
}

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value)
}

export function isPresetDifficulty(value: unknown): value is PresetDifficulty {
  return (
    typeof value === 'string' && (PRESET_DIFFICULTIES as readonly string[]).includes(value)
  )
}
