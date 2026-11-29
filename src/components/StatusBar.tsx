import { remainingMines } from '../game/board'
import { formatCounter, formatTime } from '../game/format'
import type { GameState } from '../game/types'
import { ClockIcon, FaceIcon, FlagIcon } from './icons'

interface StatusBarProps {
  state: GameState
  onRestart: () => void
}

export function StatusBar({ state, onRestart }: StatusBarProps) {
  const remaining = remainingMines(state)
  const mood = state.status === 'won' ? 'cool' : state.status === 'lost' ? 'dead' : 'happy'

  return (
    <div className="status-bar" role="group" aria-label="游戏状态">
      <div className="metric" role="group" aria-label={`剩余雷数 ${remaining}`}>
        <FlagIcon className="metric-icon" />
        <span className="metric-value">{formatCounter(remaining)}</span>
      </div>

      <button
        type="button"
        className={`restart-face restart-face--${state.status}`}
        onClick={onRestart}
        aria-label="重新开始本局"
        title="重新开始"
      >
        <FaceIcon mood={mood} className="restart-face-icon" />
      </button>

      <div className="metric metric--right" role="group" aria-label={`用时 ${state.elapsed} 秒`}>
        <ClockIcon className="metric-icon" />
        <span className="metric-value">{formatTime(state.elapsed)}</span>
      </div>
    </div>
  )
}
