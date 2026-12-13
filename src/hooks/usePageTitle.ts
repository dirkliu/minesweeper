import { useEffect } from 'react'

const BASE_TITLE = '扫雷'

export function usePageTitle(title?: string): void {
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · ${BASE_TITLE}` : BASE_TITLE
    return () => {
      document.title = previous
    }
  }, [title])
}
