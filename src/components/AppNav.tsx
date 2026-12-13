import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { MineIcon } from './icons'

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'nav-link is-active' : 'nav-link'
}

export function AppNav() {
  const { user, status, logout } = useAuth()
  const location = useLocation()
  const loginTarget = `/login?from=${encodeURIComponent(location.pathname + location.search)}`

  return (
    <header className="app-header">
      <Link to="/" className="brand" aria-label="扫雷首页">
        <span className="brand-mark" aria-hidden="true">
          <MineIcon />
        </span>
        <span>
          <span className="brand-title">扫雷</span>
          <span className="brand-subtitle">MINESWEEPER</span>
        </span>
      </Link>

      <nav className="app-nav" aria-label="主导航">
        <NavLink to="/" end className={navClass}>
          游戏
        </NavLink>
        <NavLink to="/history" className={navClass}>
          历史记录
        </NavLink>
        <NavLink to="/leaderboard" className={navClass}>
          排行榜
        </NavLink>
      </nav>

      <div className="auth-area">
        {status === 'loading' ? (
          <span className="auth-loading" aria-live="polite">
            正在确认登录状态…
          </span>
        ) : user ? (
          <>
            <span className="user-chip" title={`当前用户 ${user.username}`}>
              <span className="user-dot" aria-hidden="true" />@{user.username}
            </span>
            <button
              type="button"
              className="button button--ghost button--tiny"
              onClick={() => {
                void logout()
              }}
            >
              退出
            </button>
          </>
        ) : (
          <Link className="button button--primary button--small" to={loginTarget}>
            登录 / 注册
          </Link>
        )}
      </div>
    </header>
  )
}
