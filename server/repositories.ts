import type { StatementSync } from 'node:sqlite'
import type {
  ApiBoardConfig,
  Difficulty,
  GameRecordDto,
  LeaderboardEntry,
  PresetDifficulty,
  PublicUser,
} from '../shared/api-types'
import type { AppDatabase } from './db'

interface UserRow {
  id: number
  username: string
  username_key: string
  password_hash: string
  password_salt: string
  created_at: string
}

interface RecordRow {
  id: number
  difficulty: string
  seconds: number
  config_json: string | null
  completed_at: string
}

interface LeaderboardRow {
  username: string
  seconds: number
  completed_at: string
}

export interface CreateUserInput {
  username: string
  usernameKey: string
  passwordHash: string
  passwordSalt: string
  createdAt: string
}

export interface CreateSessionInput {
  tokenHash: string
  userId: number
  createdAt: string
  expiresAt: string
}

export interface InsertRecordInput {
  userId: number
  clientGameId: string
  difficulty: Difficulty
  seconds: number
  config: ApiBoardConfig | null
  completedAt: string
}

export interface InsertRecordResult {
  record: GameRecordDto
  created: boolean
}

function parseConfig(row: RecordRow): ApiBoardConfig | null {
  if (!row.config_json) return null
  try {
    const parsed = JSON.parse(row.config_json) as Partial<ApiBoardConfig>
    if (
      typeof parsed.rows === 'number' &&
      typeof parsed.cols === 'number' &&
      typeof parsed.mines === 'number'
    ) {
      return { rows: parsed.rows, cols: parsed.cols, mines: parsed.mines }
    }
    return null
  } catch {
    return null
  }
}

function toRecord(row: RecordRow): GameRecordDto {
  return {
    id: Number(row.id),
    difficulty: row.difficulty as Difficulty,
    seconds: Number(row.seconds),
    config: parseConfig(row),
    completedAt: String(row.completed_at),
  }
}

export class Repositories {
  private readonly findUserStmt: StatementSync
  private readonly insertUserStmt: StatementSync
  private readonly insertSessionStmt: StatementSync
  private readonly findSessionUserStmt: StatementSync
  private readonly deleteSessionStmt: StatementSync
  private readonly deleteExpiredSessionsStmt: StatementSync
  private readonly insertRecordStmt: StatementSync
  private readonly findRecordStmt: StatementSync
  private readonly listHistoryStmt: StatementSync
  private readonly countHistoryStmt: StatementSync
  private readonly leaderboardStmt: StatementSync

  constructor(private readonly db: AppDatabase) {
    this.findUserStmt = db.prepare(
      `SELECT id, username, username_key, password_hash, password_salt, created_at
       FROM users WHERE username_key = ?`,
    )
    this.insertUserStmt = db.prepare(
      `INSERT INTO users (username, username_key, password_hash, password_salt, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    this.insertSessionStmt = db.prepare(
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
       VALUES (?, ?, ?, ?)`,
    )
    this.findSessionUserStmt = db.prepare(
      `SELECT u.id, u.username, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    this.deleteSessionStmt = db.prepare('DELETE FROM sessions WHERE token_hash = ?')
    this.deleteExpiredSessionsStmt = db.prepare('DELETE FROM sessions WHERE expires_at <= ?')
    this.insertRecordStmt = db.prepare(
      `INSERT OR IGNORE INTO game_records
         (user_id, client_game_id, difficulty, seconds, config_json, completed_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    this.findRecordStmt = db.prepare(
      `SELECT id, difficulty, seconds, config_json, completed_at
       FROM game_records WHERE user_id = ? AND client_game_id = ?`,
    )
    this.listHistoryStmt = db.prepare(
      `SELECT id, difficulty, seconds, config_json, completed_at
       FROM game_records
       WHERE user_id = ? AND difficulty = ?
       ORDER BY seconds ASC, completed_at ASC, id ASC
       LIMIT ? OFFSET ?`,
    )
    this.countHistoryStmt = db.prepare(
      `SELECT COUNT(*) AS total FROM game_records
       WHERE user_id = ? AND difficulty = ?`,
    )
    this.leaderboardStmt = db.prepare(
      `WITH best AS (
         SELECT r.id, r.user_id, r.seconds, r.completed_at,
                ROW_NUMBER() OVER (
                  PARTITION BY r.user_id
                  ORDER BY r.seconds ASC, r.completed_at ASC, r.id ASC
                ) AS rn
         FROM game_records r
         WHERE r.difficulty = ?
       )
       SELECT u.username, b.seconds, b.completed_at
       FROM best b JOIN users u ON u.id = b.user_id
       WHERE b.rn = 1
       ORDER BY b.seconds ASC, b.completed_at ASC, u.username ASC
       LIMIT ?`,
    )
  }

  findUserByKey(usernameKey: string): UserRow | undefined {
    return this.findUserStmt.get(usernameKey) as UserRow | undefined
  }

  createUser(input: CreateUserInput): UserRow {
    const info = this.insertUserStmt.run(
      input.username,
      input.usernameKey,
      input.passwordHash,
      input.passwordSalt,
      input.createdAt,
    )
    const user = this.db
      .prepare(
        `SELECT id, username, username_key, password_hash, password_salt, created_at
         FROM users WHERE id = ?`,
      )
      .get(info.lastInsertRowid) as UserRow | undefined
    if (!user) throw new Error('创建用户后无法读取')
    return user
  }

  createSession(input: CreateSessionInput): void {
    this.insertSessionStmt.run(
      input.tokenHash,
      input.userId,
      input.createdAt,
      input.expiresAt,
    )
  }

  findSessionUser(tokenHash: string, nowIso: string): PublicUser | undefined {
    const row = this.findSessionUserStmt.get(tokenHash, nowIso) as
      | { id: number; username: string; created_at: string }
      | undefined
    if (!row) return undefined
    return { id: Number(row.id), username: row.username, createdAt: row.created_at }
  }

  deleteSession(tokenHash: string): void {
    this.deleteSessionStmt.run(tokenHash)
  }

  deleteExpiredSessions(nowIso: string): void {
    this.deleteExpiredSessionsStmt.run(nowIso)
  }

  insertRecord(input: InsertRecordInput): InsertRecordResult {
    const configJson = input.config ? JSON.stringify(input.config) : null
    const info = this.insertRecordStmt.run(
      input.userId,
      input.clientGameId,
      input.difficulty,
      input.seconds,
      configJson,
      input.completedAt,
      input.completedAt,
    )

    const row = this.findRecordStmt.get(input.userId, input.clientGameId) as
      | RecordRow
      | undefined
    if (!row) throw new Error('写入记录后无法读取')
    return { record: toRecord(row), created: Number(info.changes) > 0 }
  }

  listHistory(
    userId: number,
    difficulty: Difficulty,
    limit: number,
    offset: number,
  ): { items: GameRecordDto[]; total: number } {
    const items = (this.listHistoryStmt.all(userId, difficulty, limit, offset) ??
      []) as unknown as RecordRow[]
    const countRow = this.countHistoryStmt.get(userId, difficulty) as
      | { total: number | bigint }
      | undefined
    return {
      items: items.map(toRecord),
      total: Number(countRow?.total ?? 0),
    }
  }

  listLeaderboard(difficulty: PresetDifficulty, limit = 20): LeaderboardEntry[] {
    const rows = (this.leaderboardStmt.all(difficulty, limit) ?? []) as unknown as LeaderboardRow[]
    return rows.map((row, index) => ({
      rank: index + 1,
      username: String(row.username),
      seconds: Number(row.seconds),
      completedAt: String(row.completed_at),
    }))
  }

  close(): void {
    this.db.close()
  }
}
