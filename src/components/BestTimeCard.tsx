import { useEffect, useState } from 'react'
import { DIFFICULTIES, DIFFICULTY_LABELS } from '../game/config'
import { formatTime } from '../game/format'
import type { BestTimes, Difficulty } from '../game/types'

interface BestTimeCardProps {
  current: Difficulty
  bestTimes: BestTimes
  onClear: () => void
}

export function BestTimeCard({ current, bestTimes, onClear }: BestTimeCardProps) {
  const [confirming, setConfirming] = useState(false)
  const currentBest = bestTimes[current]

  useEffect(() => {
    setConfirming(false)
  }, [current])

  return (
    <section className="panel best-card" aria-labelledby="best-title">
      <div className="panel-heading">
        <h2 id="best-title">最佳成绩</h2>
        <span className="panel-sub">本机</span>
      </div>

      <ul className="best-list">
        {DIFFICULTIES.map((difficulty) => {
          const time = bestTimes[difficulty]
          return (
            <li
              key={difficulty}
              className={difficulty === current ? 'is-current' : undefined}
            >
              <span className="best-name">
                {DIFFICULTY_LABELS[difficulty]}
                {difficulty === current ? <span className="best-dot" aria-hidden="true" /> : null}
              </span>
              <span className={`best-time${time === undefined ? ' is-empty' : ''}`}>
                {time === undefined ? '--' : formatTime(time)}
              </span>
            </li>
          )
        })}
      </ul>

      <div className="best-actions">
        {confirming ? (
          <div className="confirm-row">
            <span>清除「{DIFFICULTY_LABELS[current]}」记录？</span>
            <button
              type="button"
              className="mini-button mini-button--danger"
              onClick={() => {
                onClear()
                setConfirming(false)
              }}
            >
              确认
            </button>
            <button
              type="button"
              className="mini-button"
              onClick={() => setConfirming(false)}
            >
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="text-button"
            disabled={currentBest === undefined}
            onClick={() => setConfirming(true)}
          >
            清除当前难度记录
          </button>
        )}
      </div>
    </section>
  )
}
