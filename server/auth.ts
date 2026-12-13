import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto'
import type { PublicUser } from '../shared/api-types'

export const SESSION_COOKIE = 'ms_session'
export const PASSWORD_KEY_LENGTH = 64

const DUMMY_SALT = '00112233445566778899aabbccddeeff'

function scryptAsync(password: string, salt: string, keyLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, (error, key) => {
      if (error) reject(error)
      else resolve(key)
    })
  })
}

export async function hashPassword(
  password: string,
): Promise<{ passwordHash: string; passwordSalt: string }> {
  const passwordSalt = randomBytes(16).toString('hex')
  const derived = await scryptAsync(password, passwordSalt, PASSWORD_KEY_LENGTH)
  return { passwordHash: derived.toString('hex'), passwordSalt }
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
  passwordSalt: string,
): Promise<boolean> {
  try {
    const expected = Buffer.from(passwordHash, 'hex')
    if (expected.length !== PASSWORD_KEY_LENGTH) return false
    const derived = await scryptAsync(password, passwordSalt, PASSWORD_KEY_LENGTH)
    return timingSafeEqual(expected, derived)
  } catch {
    return false
  }
}

/** 用户不存在时也执行一次等价 scrypt，降低用户名枚举的时序差异。 */
export async function verifyDummyPassword(password: string): Promise<void> {
  await scryptAsync(password, DUMMY_SALT, PASSWORD_KEY_LENGTH)
}

export function createSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url')
  return { token, tokenHash: hashToken(token) }
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function toPublicUser(row: {
  id: number
  username: string
  created_at: string
}): PublicUser {
  return {
    id: row.id,
    username: row.username,
    createdAt: row.created_at,
  }
}

interface RateEntry {
  failures: number
  resetAt: number
}

/** 进程内登录失败限流；重启后清空，适合单实例部署。 */
export class LoginRateLimiter {
  private readonly entries = new Map<string, RateEntry>()

  constructor(
    private readonly limit = 10,
    private readonly windowMs = 15 * 60 * 1000,
    private readonly enabled = true,
  ) {}

  check(key: string, nowMs: number): boolean {
    if (!this.enabled) return false
    const entry = this.entries.get(key)
    if (!entry) return false
    if (nowMs >= entry.resetAt) {
      this.entries.delete(key)
      return false
    }
    return entry.failures >= this.limit
  }

  recordFailure(key: string, nowMs: number): void {
    if (!this.enabled) return
    const entry = this.entries.get(key)
    if (!entry || nowMs >= entry.resetAt) {
      this.entries.set(key, { failures: 1, resetAt: nowMs + this.windowMs })
      return
    }
    entry.failures += 1
  }

  clear(key: string): void {
    this.entries.delete(key)
  }

  reset(): void {
    this.entries.clear()
  }
}
