import type {
  ApiErrorBody,
  AuthResponse,
  Difficulty,
  HistoryResponse,
  LeaderboardResponse,
  MeResponse,
  PresetDifficulty,
  RecordPayload,
  RecordResponse,
} from '../../shared/api-types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): () => void {
  unauthorizedHandler = handler
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  signal?: AbortSignal
  notifyUnauthorized?: boolean
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers()
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK', '网络连接失败，请检查网络后重试')
  }

  if (response.status === 401 && options.notifyUnauthorized !== false) {
    unauthorizedHandler?.()
  }

  if (!response.ok) {
    let code = 'HTTP_ERROR'
    let message = `请求失败（${response.status}）`
    try {
      const body = (await response.json()) as ApiErrorBody
      if (body?.error?.message) {
        message = body.error.message
        code = body.error.code ?? code
      }
    } catch {
      // 保持默认错误文案
    }
    throw new ApiError(response.status, code, message)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const api = {
  me(signal?: AbortSignal): Promise<MeResponse> {
    return request<MeResponse>('/api/auth/me', { signal, notifyUnauthorized: false })
  },

  register(username: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: { username, password },
      notifyUnauthorized: false,
    })
  },

  login(username: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
      notifyUnauthorized: false,
    })
  },

  async logout(): Promise<void> {
    await request<void>('/api/auth/logout', {
      method: 'POST',
      notifyUnauthorized: false,
    })
  },

  createRecord(payload: RecordPayload, signal?: AbortSignal): Promise<RecordResponse> {
    return request<RecordResponse>('/api/records', {
      method: 'POST',
      body: payload,
      signal,
    })
  },

  getHistory(
    difficulty: Difficulty,
    limit: number,
    offset: number,
    signal?: AbortSignal,
  ): Promise<HistoryResponse> {
    const params = new URLSearchParams({
      difficulty,
      limit: String(limit),
      offset: String(offset),
    })
    return request<HistoryResponse>(`/api/me/history?${params.toString()}`, { signal })
  },

  getLeaderboard(
    difficulty: PresetDifficulty,
    signal?: AbortSignal,
  ): Promise<LeaderboardResponse> {
    const params = new URLSearchParams({ difficulty })
    return request<LeaderboardResponse>(`/api/leaderboard?${params.toString()}`, { signal })
  },
}

export function errorMessage(error: unknown, fallback = '请求失败，请稍后重试'): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}
