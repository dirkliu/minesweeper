import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  PRESET_CONFIGS,
  describeConfig,
} from '../game/config'
import type { BoardConfig, Difficulty } from '../game/types'

interface DifficultyTabsProps {
  current: Difficulty
  custom: BoardConfig
  onSelect: (difficulty: Difficulty) => void
  onOpenCustom: () => void
}

export function DifficultyTabs({
  current,
  custom,
  onSelect,
  onOpenCustom,
}: DifficultyTabsProps) {
  return (
    <div className="difficulty-tabs" role="group" aria-label="难度选择">
      {DIFFICULTIES.map((difficulty) => {
        const config = difficulty === 'custom' ? custom : PRESET_CONFIGS[difficulty]
        const active = current === difficulty
        return (
          <button
            key={difficulty}
            type="button"
            className={`difficulty-tab${active ? ' is-active' : ''}`}
            aria-pressed={active}
            title={`${DIFFICULTY_LABELS[difficulty]} · ${describeConfig(config)}`}
            onClick={() => {
              if (difficulty === 'custom') {
                onOpenCustom()
              } else {
                onSelect(difficulty)
              }
            }}
          >
            <span className="difficulty-name">{DIFFICULTY_LABELS[difficulty]}</span>
            <span className="difficulty-meta">
              {config.cols}×{config.rows}
            </span>
          </button>
        )
      })}
    </div>
  )
}
