import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { ApiBoardConfig, Difficulty, GameRecordDto } from '../../shared/api-types'
import { isDifficulty } from '../../shared/api-types'
import { api, errorMessage } from '../api/client'
import { PageTabs } from '../components/PageTabs'
import { DIFFICULTIES, DIFFICULTY_LABELS } from '../game/config'
import { formatDateTime, formatTime } from '../game/format'
import { useApiResource } from '../hooks/useApiResource'
import { usePageTitle } from '../hooks/usePageTitle'

const PAGE_SIZE = 50

const HISTORY_TABS = DIFFICULTIES.map((difficulty) => ({
  value: difficulty,
  label: DIFFICULTY_LABELS[difficulty],
}))

function configText(config: ApiBoardConfig | null): string {
  return config ? `${config.rows} × ${config.cols} · ${config.mines} 雷` : '--'
}

export function HistoryPage() {
  usePageTitle('我的战绩')
  const [searchParams, setSearchParams] = useSearchParams()
  const rawDifficulty = searchParams.get('difficulty')
  const difficulty: Difficulty = isDifficulty(rawDifficulty) ? rawDifficulty : 'beginner'

  const loader = (signal: AbortSignal) =>
    api.getHistory(difficulty, PAGE_SIZE, 0, signal)
  const { data, loading, error, reload } = useApiResource(loader, [difficulty])

  const [items, setItems] = useState<GameRecordDto[]>([])
  const [total, setTotal] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const activeDifficulty = useRef<Difficulty>(difficulty)

  useEffect(() => {
    activeDifficulty.current = difficulty
    setItems([])
    setTotal(0)
    setLoadMoreError(null)
  }, [difficulty])

  useEffect(() => {
    if (data) {
      setItems(data.items)
      setTotal(data.total)
    }
  }, [data])

  async function loadMore(): Promise<void> {
    if (loadingMore) return
    setLoadingMore(true)
    setLoadMoreError(null)
    const requestedDifficulty = difficulty
    try {
      const page = await api.getHistory(requestedDifficulty, PAGE_SIZE, items.length)
      if (activeDifficulty.current !== requestedDifficulty) return
      setItems((current) => [...current, ...page.items])
      setTotal(page.total)
    } catch (reason) {
      if (activeDifficulty.current === requestedDifficulty) {
        setLoadMoreError(errorMessage(reason, '加载更多失败'))
      }
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div className="page-shell">
      <header className="page-heading">
        <div>
          <p className="eyebrow">HISTORY</p>
          <h1>我的战绩</h1>
          <p className="page-subtitle">仅展示当前账号的成功记录，按用时从快到慢排列。</p>
        </div>
        <div className="page-heading-stat">
          <span className="page-heading-number">{total}</span>
          <span>次成功</span>
        </div>
      </header>

      <PageTabs
        tabs={HISTORY_TABS}
        value={difficulty}
        onChange={(next) => setSearchParams({ difficulty: next })}
        ariaLabel="选择历史记录难度"
      />

      <section className="page-panel" aria-busy={loading}>
        {loading ? (
          <div className="page-state">
            <span className="spinner" aria-hidden="true" />
            <p>正在加载战绩…</p>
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
            <h2>还没有这个难度的成功记录</h2>
            <p>完成一局{difficulty === 'custom' ? '自定义' : DIFFICULTY_LABELS[difficulty]}扫雷后，成绩会出现在这里。</p>
            <Link className="button button--primary button--small" to="/">
              去玩一局
            </Link>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table history-table">
                <caption className="sr-only">
                  {DIFFICULTY_LABELS[difficulty]}难度成功记录，按用时升序
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="col-index">#</th>
                    <th scope="col">用时</th>
                    {difficulty === 'custom' ? <th scope="col">棋盘</th> : null}
                    <th scope="col">完成时间</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={item.id}>
                      <td className="col-index">{index + 1}</td>
                      <td>
                        <span className="time-value">{formatTime(item.seconds)}</span>
                        <span className="time-unit">秒</span>
                      </td>
                      {difficulty === 'custom' ? <td>{configText(item.config)}</td> : null}
                      <td className="muted-cell">{formatDateTime(item.completedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {loadMoreError ? (
              <p className="inline-error" role="alert">
                {loadMoreError}
              </p>
            ) : null}

            {items.length < total ? (
              <div className="page-actions">
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                >
                  {loadingMore ? '加载中…' : `加载更多（已显示 ${items.length}/${total}）`}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  )
}
