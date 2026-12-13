import { useEffect } from 'react'
import type { RecordSaveState } from '../hooks/useRecordSave'
import { DIFFICULTY_LABELS } from '../game/config'
import { formatTime } from '../game/format'
import type { Difficulty, GameState } from '../game/types'
import { MineIcon, SparkIcon } from './icons'

interface ResultOverlayProps {
  state: GameState
  difficulty: Difficulty
  bestTime: number | undefined
  isNewRecord: boolean
  onRestart: () => void
  onDismiss: () => void
  recordSave?: {
    state: RecordSaveState
    errorMessage: string | null
    onRetry: () => void
    onLogin: () => void
  }
}

export function ResultOverlay({
  state,
  difficulty,
  bestTime,
  isNewRecord,
  onRestart,
  onDismiss,
  recordSave,
}: ResultOverlayProps) {
  const won = state.status === 'won'
  const wrongFlags = state.cells.filter(
    (cell) => !cell.mine && cell.state === 'flagged',
  ).length

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onDismiss])

  return (
    <div
      className="modal-backdrop result-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      <div
        className={`modal-card result-card result-card--${state.status}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
        aria-describedby="result-desc"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="result-icon" aria-hidden="true">
          {won ? <SparkIcon /> : <MineIcon />}
        </div>

        {isNewRecord ? <span className="record-badge">★ 新纪录</span> : null}

        <h2 id="result-title">{won ? '扫雷成功' : '踩到地雷了'}</h2>
        <p id="result-desc" className="result-desc">
          {won
            ? '所有安全格都已翻开，这一局干净利落。'
            : wrongFlags > 0
              ? `这局有 ${wrongFlags} 面旗帜插错了位置。`
              : '别灰心，下一局的第一次点击依然安全。'}
        </p>

        <div className="result-stats">
          <div className="result-stat">
            <span className="result-stat-label">用时</span>
            <span className="result-stat-value">{formatTime(state.elapsed)}</span>
            <span className="result-stat-unit">秒</span>
          </div>
          <div className="result-stat">
            <span className="result-stat-label">难度</span>
            <span className="result-stat-value result-stat-value--text">
              {DIFFICULTY_LABELS[difficulty]}
            </span>
          </div>
          <div className="result-stat">
            <span className="result-stat-label">最佳</span>
            <span className="result-stat-value">
              {bestTime === undefined ? '--' : formatTime(bestTime)}
            </span>
            {bestTime === undefined ? null : <span className="result-stat-unit">秒</span>}
          </div>
        </div>

        {won && recordSave && recordSave.state !== 'idle' ? (
          <div className={`save-status save-status--${recordSave.state}`} role="status">
            {recordSave.state === 'saving' ? <span>正在保存成绩…</span> : null}
            {recordSave.state === 'saved' ? <span>✓ 已保存到历史记录</span> : null}
            {recordSave.state === 'skipped' ? (
              <span>本局为游客时获胜，未计入账号记录；下一局将自动保存。</span>
            ) : null}
            {recordSave.state === 'guest' ? (
              <span>
                登录后可将本次成绩写入历史与排行榜。
                <button type="button" className="link-button" onClick={recordSave.onLogin}>
                  去登录
                </button>
              </span>
            ) : null}
            {recordSave.state === 'error' ? (
              <span>
                {recordSave.errorMessage ?? '成绩保存失败'}
                <button type="button" className="link-button" onClick={recordSave.onRetry}>
                  重试
                </button>
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="button button--ghost" onClick={onDismiss}>
            查看棋盘
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={onRestart}
            autoFocus
          >
            再来一局
          </button>
        </div>
      </div>
    </div>
  )
}
