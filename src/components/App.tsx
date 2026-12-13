import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { AppNav } from './AppNav'
import { RequireAuth } from './RequireAuth'
import { ScrollToTop } from './ScrollToTop'
import { useGame } from '../hooks/useGame'
import { useRecordSave } from '../hooks/useRecordSave'
import type { Rng } from '../game/types'
import { AuthPage } from '../pages/AuthPage'
import { GamePage } from '../pages/GamePage'
import { HistoryPage } from '../pages/HistoryPage'
import { LeaderboardPage } from '../pages/LeaderboardPage'

interface AppProps {
  /** 可注入随机源，便于测试复现布雷结果。 */
  rng?: Rng
}

export default function App({ rng }: AppProps = {}) {
  const game = useGame(rng)
  const { user, status: authStatus } = useAuth()
  const recordSave = useRecordSave({
    gameId: game.gameId,
    status: game.state.status,
    elapsed: game.state.elapsed,
    difficulty: game.settings.difficulty,
    config: game.state.config,
    user,
    authStatus,
  })

  return (
    <div className="app-shell">
      <div className="ambient ambient--one" aria-hidden="true" />
      <div className="ambient ambient--two" aria-hidden="true" />

      <ScrollToTop />
      <AppNav />

      <Routes>
        <Route path="/" element={<GamePage game={game} recordSave={recordSave} />} />
        <Route path="/login" element={<AuthPage />} />
        <Route
          path="/history"
          element={
            <RequireAuth>
              <HistoryPage />
            </RequireAuth>
          }
        />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <footer className="app-footer">
        <span>首击安全</span>
        <span>账号战绩</span>
        <span>全服排行</span>
        <span>支持触屏与键盘</span>
      </footer>
    </div>
  )
}
