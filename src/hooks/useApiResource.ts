import { useCallback, useEffect, useRef, useState } from 'react'
import type { DependencyList } from 'react'
import { errorMessage } from '../api/client'

export interface ApiResource<T> {
  data: T | null
  loading: boolean
  error: string | null
  reload: () => void
}

/**
 * 轻量查询 hook：自动中止旧请求、统一加载/错误状态。
 * loader 应使用 useCallback 保持稳定，deps 控制何时重新请求。
 */
export function useApiResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
): ApiResource<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(null)
    setData(null)

    loaderRef
      .current(controller.signal)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((reason: unknown) => {
        if (!active) return
        if (reason instanceof Error && reason.name === 'AbortError') return
        setError(errorMessage(reason))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  const reload = useCallback(() => {
    setVersion((current) => current + 1)
  }, [])

  return { data, loading, error, reload }
}
