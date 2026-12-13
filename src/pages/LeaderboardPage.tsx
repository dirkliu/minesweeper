import { Link, useSearchParams } from 'react-router-dom'
import type { LeaderboardEntry, PresetDifficulty } from '../../shared/api-types'
import { PRESET_DIFFICULTIES, isPresetDifficulty } from '../../shared/api-types'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { PageTabs } from '../components/PageTabs'
import { DIFFICULTY_LABELS } from '../game/config'
import { formatDateTime, formatTime } from '../game/format'
import { useApiResource } from '../hooks/useApiResource'
import { usePageTitle } from '../hooks/usePageTitle'

const LEADERBOARD_TABS = PRESET_DIFFICULTIES.map((difficulty) => ({
  value: difficulty,
  label: DIFFICULTY_LABELS[difficulty],
}))

function rankClass(rank: number): string {
  if (rank <= 3) return `rank-badge rank-badge--${rank}`
  return 'rank-badge'
}

export function LeaderboardPage() {
  usePageTitle('排行榜')
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawDifficulty = searchParams.get('difficulty')
  const difficulty: PresetDifficulty = isPresetDifficulty(rawDifficulty)
    ? rawDifficulty
    : 'beginner'

  const loader = (signal: AbortSignal) => api.getLeaderboard(difficulty, signal)
  const { data, loading, error, reload } = useApiResource(loader, [difficulty])
  const items = data?.items ?? []
  const currentUserOnBoard = user
    ? items.some((entry) => entry.username === user.username)
    : false

  return (
    <div className="page-shell">
      <header className="page-heading">
        <div>
          <p className="eyebrow">LEADERBOARD</p>
          <h1>全服排行榜</h1>
          <p className="page-subtitle">每位玩家每档难度只取最好成绩，用时越短排名越高。</p>
        </div>
        <div className="page-heading-stat">
          <span className="page-heading-number">{items.length}</span>
          <span>位玩家</span>
        </div>
      </header>

      <PageTabs
        tabs={LEADERBOARD_TABS}
        value={difficulty}
        onChange={(next) => setSearchParams({ difficulty: next })}
        ariaLabel="选择排行榜难度"
      />

      <section className="page-panel" aria-busy={loading}>
        {loading ? (
          <div className="page-state">
            <span className="spinner" aria-hidden="true" />
            <p>正在加载排行榜…</p>
          </div>
        ) : error ? (
          <div className="page-state" role="alert">
            <p>{error}</p>
            <button type="button" className="button button--ghost button--small" onClick={reload}>
              重新加载
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="page-state">
            <h2>这个难度还没有上榜记录</h2>
            <p>成为第一个完成{difficulty === 'expert' ? '高级' : DIFFICULTY_LABELS[difficulty]}挑战的人。</p>
            <Link className="button button--primary button--small" to="/">
              去挑战
            </Link>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table leaderboard-table">
                <caption className="sr-only">
                  {DIFFICULTY_LABELS[difficulty]}难度全服前 20 名
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="col-rank">名次</th>
                    <th scope="col">玩家</th>
                    <th scope="col">用时</th>
                    <th scope="col">达成时间</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((entry: LeaderboardEntry) => {
                    const isMe = user?.username === entry.username
                    return (
                      <tr key={`${entry.rank}-${entry.username}`} className={isMe ? 'is-me' : undefined}>
                        <td className="col-rank">
                          <span className={rankClass(entry.rank)}>{entry.rank}</span>
                        </td>
                        <td>
                          <span className="player-name">{entry.username}</span>
                          {isMe ? <span className="me-tag">我</span> : null}
                        </td>
                        <td>
                          <span className="time-value">{formatTime(entry.seconds)}</span>
                          <span className="time-unit">秒</span>
                        </td>
                        <td className="muted-cell">{formatDateTime(entry.completedAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {user && !currentUserOnBoard ? (
              <p className="leaderboard-note">
                你还没有进入这个难度的前 20 名，完成一局成功挑战即可参与排名。
              </p>
            ) : null}
            {!user ? (
              <p className="leaderboard-note">
                登录后可以保留成绩并参与排名。<Link to="/login">去登录</Link>
              </p>
            ) : null}
          </>
        )}
      </section>
    </div>
  )
}
