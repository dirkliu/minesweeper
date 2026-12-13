import { useCallback, useEffect, useRef, useState } from 'react'
import type { BoardConfig, Difficulty, GameStatus } from '../game/types'
import type { PublicUser, RecordPayload } from '../../shared/api-types'
import { ApiError, api, errorMessage } from '../api/client'
import type { AuthStatus } from '../auth/AuthContext'

export type RecordSaveState = 'idle' | 'guest' | 'skipped' | 'saving' | 'saved' | 'error'

interface UseRecordSaveOptions {
  gameId: string
  status: GameStatus
  elapsed: number
  difficulty: Difficulty
  config: BoardConfig
  user: PublicUser | null
  authStatus: AuthStatus
}

export interface RecordSaveController {
  saveState: RecordSaveState
  errorMessage: string | null
  retry: () => void
}

export function useRecordSave(options: UseRecordSaveOptions): RecordSaveController {
  const { gameId, status, elapsed, difficulty, config, user, authStatus } = options
  const [saveState, setSaveState] = useState<RecordSaveState>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const handledGameRef = useRef<string | null>(null)
  const payloadRef = useRef<RecordPayload | null>(null)
  const currentGameRef = useRef(gameId)

  useEffect(() => {
    currentGameRef.current = gameId
    handledGameRef.current = null
    payloadRef.current = null
    setSaveState('idle')
    setSaveError(null)
  }, [gameId])

  const submit = useCallback(async (payload: RecordPayload) => {
    setSaveState('saving')
    setSaveError(null)
    try {
      await api.createRecord(payload)
      if (currentGameRef.current === payload.clientGameId) {
        setSaveState('saved')
      }
    } catch (error) {
      if (currentGameRef.current !== payload.clientGameId) return
      if (error instanceof ApiError && error.status === 401) {
        setSaveState('guest')
        setSaveError(null)
        return
      }
      setSaveState('error')
      setSaveError(errorMessage(error, '成绩保存失败，请稍后重试'))
    }
  }, [])

  useEffect(() => {
    if (status !== 'won') return
    if (handledGameRef.current === gameId) return
    if (authStatus === 'loading') return

    handledGameRef.current = gameId
    if (!user) {
      setSaveState('guest')
      return
    }

    const payload: RecordPayload = {
      clientGameId: gameId,
      difficulty,
      seconds: elapsed,
      ...(difficulty === 'custom'
        ? { config: { rows: config.rows, cols: config.cols, mines: config.mines } }
        : {}),
    }
    payloadRef.current = payload
    void submit(payload)
  }, [status, gameId, authStatus, user, elapsed, difficulty, config, submit])

  useEffect(() => {
    if (status !== 'won') return
    if (handledGameRef.current !== gameId) return
    if (saveState === 'guest' && user) {
      setSaveState('skipped')
    }
  }, [status, gameId, user, saveState])

  const retry = useCallback(() => {
    const payload = payloadRef.current
    if (!payload || !user) return
    void submit(payload)
  }, [submit, user])

  return { saveState, errorMessage: saveError, retry }
}
