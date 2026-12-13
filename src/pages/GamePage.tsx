import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { BestTimeCard } from '../components/BestTimeCard'
import { CustomDialog } from '../components/CustomDialog'
import { DifficultyTabs } from '../components/DifficultyTabs'
import { GameBoard } from '../components/GameBoard'
import { HelpCard } from '../components/HelpCard'
import { ResultOverlay } from '../components/ResultOverlay'
import { StatusBar } from '../components/StatusBar'
import { MineIcon, RefreshIcon } from '../components/icons'
import { isTerminal, remainingMines } from '../game/board'
import { describeConfig } from '../game/config'
import type { BoardConfig, Difficulty } from '../game/types'
import type { GameController } from '../hooks/useGame'
import { usePageTitle } from '../hooks/usePageTitle'
import type { RecordSaveController } from '../hooks/useRecordSave'

type InputMode = 'reveal' | 'flag'

export function GamePage({
  game,
  recordSave,
}: {
  game: GameController
  recordSave: RecordSaveController
}) {
  usePageTitle()
  const { user } = useAuth()
  const navigate = useNavigate()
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
    <div className="page-shell game-page">
      <header className="page-heading game-heading">
        <div>
          <p className="eyebrow">CLASSIC</p>
          <h1>经典扫雷</h1>
          <p className="page-subtitle">首击安全 · 本地最佳与账号战绩并行记录。</p>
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
          <BestTimeCard
            current={settings.difficulty}
            bestTimes={bestTimes}
            onClear={game.clearBest}
          />
          <HelpCard />
          <section className="panel account-card">
            <div className="panel-heading">
              <h2>账号</h2>
              <span className="panel-sub">{user ? '已登录' : '游客'}</span>
            </div>
            {user ? (
              <>
                <p className="account-name">
                  <MineIcon className="account-icon" />@{user.username}
                </p>
                <div className="account-links">
                  <Link to="/history">我的战绩</Link>
                  <Link to="/leaderboard">排行榜</Link>
                </div>
              </>
            ) : (
              <>
                <p className="account-hint">登录后，胜利成绩会写入历史记录并参与全服排名。</p>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => navigate('/login')}
                >
                  登录 / 注册
                </button>
              </>
            )}
          </section>
        </aside>
      </main>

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
          recordSave={{
            state: recordSave.saveState,
            errorMessage: recordSave.errorMessage,
            onRetry: recordSave.retry,
            onLogin: () => navigate('/login'),
          }}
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
