export class ApiError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(statusCode: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
  }
}

export function badRequest(message: string, code = 'INVALID_INPUT'): ApiError {
  return new ApiError(400, code, message)
}

export function unauthorized(message = '请先登录'): ApiError {
  return new ApiError(401, 'UNAUTHORIZED', message)
}

export function conflict(message: string, code = 'CONFLICT'): ApiError {
  return new ApiError(409, code, message)
}

export function tooManyRequests(message: string): ApiError {
  return new ApiError(429, 'RATE_LIMITED', message)
}
