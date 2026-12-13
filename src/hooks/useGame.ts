import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { chordCell, createGameState, cycleMark, revealCell } from '../game/board'
import { MAX_TIME, getConfigFor, validateCustom } from '../game/config'
import { defaultRng } from '../game/random'
import type {
  BestTimes,
  BoardConfig,
  Difficulty,
  GameState,
  Rng,
  Settings,
} from '../game/types'
import {
  clearBestTime,
  loadBestTimes,
  loadSettings,
  recordBestTime,
  saveBestTimes,
  saveSettings,
} from '../storage'

type GameAction =
  | { type: 'NEW_GAME'; config: BoardConfig }
  | { type: 'REVEAL'; index: number; rng: Rng }
  | { type: 'MARK'; index: number }
  | { type: 'CHORD'; index: number; rng: Rng }
  | { type: 'TICK' }

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'NEW_GAME':
      return createGameState(action.config)
    case 'REVEAL':
      return revealCell(state, action.index, action.rng)
    case 'MARK':
      return cycleMark(state, action.index)
    case 'CHORD':
      return chordCell(state, action.index, action.rng)
    case 'TICK': {
      if (state.status !== 'playing') return state
      if (state.elapsed >= MAX_TIME) return state
      return { ...state, elapsed: state.elapsed + 1 }
    }
    default:
      return state
  }
}

function createGameId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export interface GameController {
  /** 本局唯一标识，用于服务端成绩幂等提交。 */
  gameId: string
  state: GameState
  settings: Settings
  bestTimes: BestTimes
  isNewRecord: boolean
  resultDismissed: boolean
  startGame: (difficulty: Difficulty, custom?: BoardConfig) => void
  startCustom: (custom: BoardConfig) => boolean
  restart: () => void
  reveal: (index: number) => void
  mark: (index: number) => void
  chord: (index: number) => void
  dismissResult: () => void
  clearBest: () => void
}

/** 游戏编排：纯函数引擎 + 计时 + 设置/成绩持久化。 */
export function useGame(rng: Rng = defaultRng): GameController {
  const [initialSettings] = useState<Settings>(loadSettings)
  const [gameId, setGameId] = useState<string>(() => createGameId())
  const [settings, setSettings] = useState<Settings>(initialSettings)
  const [bestTimes, setBestTimes] = useState<BestTimes>(loadBestTimes)
  const [state, dispatch] = useReducer(gameReducer, initialSettings, (initial) =>
    createGameState(getConfigFor(initial.difficulty, initial.custom)),
  )
  const [isNewRecord, setIsNewRecord] = useState(false)
  const [resultDismissed, setResultDismissed] = useState(false)
  const recordedStateRef = useRef<GameState | null>(null)

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    saveBestTimes(bestTimes)
  }, [bestTimes])

  useEffect(() => {
    if (state.status !== 'playing') return
    const timer = window.setInterval(() => dispatch({ type: 'TICK' }), 1000)
    return () => window.clearInterval(timer)
  }, [state.status])

  useEffect(() => {
    if (state.status !== 'won') return
    if (recordedStateRef.current === state) return
    recordedStateRef.current = state
    const previousBest = bestTimes[settings.difficulty]
    const qualifies =
      state.elapsed >= 1 &&
      (previousBest === undefined || state.elapsed < previousBest)
    setIsNewRecord(qualifies)
    if (qualifies) {
      setBestTimes((current) => recordBestTime(current, settings.difficulty, state.elapsed))
    }
  }, [state, settings.difficulty, bestTimes])

  const startGame = useCallback(
    (difficulty: Difficulty, custom?: BoardConfig) => {
      const nextCustom = custom ? { ...custom } : { ...settings.custom }
      dispatch({ type: 'NEW_GAME', config: getConfigFor(difficulty, nextCustom) })
      setSettings({ difficulty, custom: nextCustom })
      setResultDismissed(false)
      setIsNewRecord(false)
      recordedStateRef.current = null
      setGameId(createGameId())
    },
    [settings.custom],
  )

  const startCustom = useCallback(
    (custom: BoardConfig): boolean => {
      if (!validateCustom(custom).ok) return false
      const config: BoardConfig = {
        rows: custom.rows,
        cols: custom.cols,
        mines: custom.mines,
      }
      dispatch({ type: 'NEW_GAME', config })
      setSettings({ difficulty: 'custom', custom: config })
      setResultDismissed(false)
      setIsNewRecord(false)
      recordedStateRef.current = null
      setGameId(createGameId())
      return true
    },
    [],
  )

  const restart = useCallback(() => {
    dispatch({ type: 'NEW_GAME', config: state.config })
    setResultDismissed(false)
    setIsNewRecord(false)
    recordedStateRef.current = null
    setGameId(createGameId())
  }, [state.config])

  const reveal = useCallback(
    (index: number) => {
      dispatch({ type: 'REVEAL', index, rng })
    },
    [rng],
  )

  const mark = useCallback((index: number) => {
    dispatch({ type: 'MARK', index })
  }, [])

  const chord = useCallback(
    (index: number) => {
      dispatch({ type: 'CHORD', index, rng })
    },
    [rng],
  )

  const dismissResult = useCallback(() => {
    setResultDismissed(true)
  }, [])

  const clearBest = useCallback(() => {
    setBestTimes((current) => clearBestTime(current, settings.difficulty))
    setIsNewRecord(false)
  }, [settings.difficulty])

  return {
    gameId,
    state,
    settings,
    bestTimes,
    isNewRecord,
    resultDismissed,
    startGame,
    startCustom,
    restart,
    reveal,
    mark,
    chord,
    dismissResult,
    clearBest,
  }
}
