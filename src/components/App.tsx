import { useState } from 'react'
import { isTerminal, remainingMines } from '../game/board'
import { describeConfig } from '../game/config'
import type { BoardConfig, Difficulty, Rng } from '../game/types'
import { useGame } from '../hooks/useGame'
import { BestTimeCard } from './BestTimeCard'
import { CustomDialog } from './CustomDialog'
import { DifficultyTabs } from './DifficultyTabs'
import { GameBoard } from './GameBoard'
import { HelpCard } from './HelpCard'
import { ResultOverlay } from './ResultOverlay'
import { StatusBar } from './StatusBar'
import { MineIcon, RefreshIcon } from './icons'

type InputMode = 'reveal' | 'flag'

interface AppProps {
  /** 可注入随机源，便于测试复现布雷结果。 */
  rng?: Rng
}

export default function App({ rng }: AppProps = {}) {
  const game = useGame(rng)
  const [inputMode, setInputMode] = useState<InputMode>('reveal')
  const [customOpen, setCustomOpen] = useState(false)

  const { state, settings, bestTimes } = game
  const terminal = isTerminal(state)
  const remaining = remainingMines(state)
  const currentBest = bestTimes[settings.difficulty]

  const statusText =
    state.status === 'won'
      ? '胜利'
      : state.status === 'lost'
        ? '失败'
        : state.status === 'playing'
          ? '进行中'
          : '准备就绪'

  const liveText =
    state.status === 'won'
      ? `胜利，用时 ${state.elapsed} 秒`
      : state.status === 'lost'
        ? '失败，踩到了地雷'
        : state.status === 'playing'
          ? `进行中，剩余 ${remaining} 颗雷`
          : '准备就绪，点击任意格子开始，第一次点击必定安全'

  function handleSelectDifficulty(difficulty: Difficulty): void {
    game.startGame(difficulty)
  }

  function handleConfirmCustom(config: BoardConfig): void {
    if (game.startCustom(config)) {
      setCustomOpen(false)
    }
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient--one" aria-hidden="true" />
      <div className="ambient ambient--two" aria-hidden="true" />

      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <MineIcon />
          </div>
          <div>
            <h1 className="brand-title">扫雷</h1>
            <p className="brand-subtitle">MINESWEEPER</p>
          </div>
        </div>
        <DifficultyTabs
          current={settings.difficulty}
          custom={settings.custom}
          onSelect={handleSelectDifficulty}
          onOpenCustom={() => setCustomOpen(true)}
        />
      </header>

      <main className="layout">
        <section className="game-card" aria-label="扫雷游戏区">
          <StatusBar state={state} onRestart={game.restart} />
          <GameBoard
            state={state}
            flagMode={inputMode === 'flag'}
            onReveal={game.reveal}
            onMark={game.mark}
            onChord={game.chord}
          />
          <div className="game-toolbar">
            <div className="mode-toggle" role="group" aria-label="操作模式">
              <button
                type="button"
                className={inputMode === 'reveal' ? 'is-active' : undefined}
                aria-pressed={inputMode === 'reveal'}
                onClick={() => setInputMode('reveal')}
              >
                翻开
              </button>
              <button
                type="button"
                className={inputMode === 'flag' ? 'is-active' : undefined}
                aria-pressed={inputMode === 'flag'}
                onClick={() => setInputMode('flag')}
              >
                标记
              </button>
            </div>

            <p className="game-status">
              <span className="game-status-text">{statusText}</span>
              <span className="game-status-sep" aria-hidden="true">
                ·
              </span>
              <span>{describeConfig(state.config)}</span>
            </p>

            <button
              type="button"
              className="button button--ghost button--small"
              onClick={game.restart}
            >
              <RefreshIcon />
              新开一局
            </button>
          </div>
          <p className="mode-hint">
            {inputMode === 'flag'
              ? '标记模式：轻点未翻开格循环插旗 / 问号'
              : '翻开模式：左键翻开，右键插旗，双击数字和弦'}
          </p>
        </section>

        <aside className="sidebar">
          <BestTimeCard current={settings.difficulty} bestTimes={bestTimes} onClear={game.clearBest} />
          <HelpCard />
        </aside>
      </main>

      <footer className="app-footer">
        <span>首击安全</span>
        <span>本地记录</span>
        <span>支持触屏与键盘</span>
      </footer>

      <p className="sr-only" aria-live="polite">
        {liveText}
      </p>

      {terminal && !game.resultDismissed ? (
        <ResultOverlay
          state={state}
          difficulty={settings.difficulty}
          bestTime={currentBest}
          isNewRecord={game.isNewRecord}
          onRestart={game.restart}
          onDismiss={game.dismissResult}
        />
      ) : null}

      <CustomDialog
        open={customOpen}
        initial={settings.custom}
        onClose={() => setCustomOpen(false)}
        onConfirm={handleConfirmCustom}
      />
    </div>
  )
}
