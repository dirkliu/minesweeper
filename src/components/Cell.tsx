import { memo, useEffect, useRef } from 'react'
import type {
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
} from 'react'
import type { Cell as CellModel, GameStatus } from '../game/types'
import { FlagIcon, MineIcon } from './icons'

const ARROW_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const
export type ArrowKey = (typeof ARROW_KEYS)[number]

const LONG_PRESS_MS = 450

interface CellProps {
  cell: CellModel
  index: number
  row: number
  col: number
  status: GameStatus
  exploded: boolean
  flagMode: boolean
  tabbable: boolean
  onReveal: (index: number) => void
  onMark: (index: number) => void
  onChord: (index: number) => void
  onFocusCell: (index: number) => void
  onNavigate: (index: number, key: ArrowKey) => void
}

export const Cell = memo(function Cell({
  cell,
  index,
  row,
  col,
  status,
  exploded,
  flagMode,
  tabbable,
  onReveal,
  onMark,
  onChord,
  onFocusCell,
  onNavigate,
}: CellProps) {
  const longPressTimer = useRef<number | null>(null)
  const longPressFired = useRef(false)
  const suppressClickUntil = useRef(0)
  const pointerType = useRef('mouse')
  const pointerStart = useRef<{ x: number; y: number } | null>(null)

  const terminal = status === 'won' || status === 'lost'
  const revealed = cell.state === 'revealed'
  const flagged = cell.state === 'flagged'
  const question = cell.state === 'question'
  const wrongFlag = status === 'lost' && flagged && !cell.mine
  const autoFlag = status === 'won' && flagged && cell.mine

  useEffect(() => {
    return () => {
      if (longPressTimer.current !== null) {
        window.clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
    }
  }, [])

  function clearLongPress(): void {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>): void {
    pointerType.current = event.pointerType || 'mouse'
    if (terminal || event.button !== 0) return
    longPressFired.current = false
    pointerStart.current = { x: event.clientX, y: event.clientY }
    if (event.pointerType === 'mouse') return
    clearLongPress()
    longPressTimer.current = window.setTimeout(() => {
      longPressFired.current = true
      suppressClickUntil.current = Date.now() + 500
      onMark(index)
    }, LONG_PRESS_MS)
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>): void {
    const start = pointerStart.current
    if (!start) return
    if (Math.abs(event.clientX - start.x) > 10 || Math.abs(event.clientY - start.y) > 10) {
      clearLongPress()
      pointerStart.current = null
    }
  }

  function handlePointerEnd(): void {
    clearLongPress()
    pointerStart.current = null
  }

  function handleClick(event: MouseEvent<HTMLButtonElement>): void {
    if (terminal) return
    if (longPressFired.current) {
      longPressFired.current = false
      return
    }
    if (Date.now() < suppressClickUntil.current) return

    const keyboard = event.detail === 0
    const touchLike = !keyboard && pointerType.current !== 'mouse'

    if (touchLike && revealed && cell.adjacent > 0) {
      onChord(index)
      return
    }
    if (!keyboard && flagMode && !revealed) {
      onMark(index)
      return
    }
    onReveal(index)
  }

  function handleDoubleClick(event: MouseEvent<HTMLButtonElement>): void {
    if (terminal) return
    if (pointerType.current !== 'mouse') return
    if (!revealed || cell.adjacent === 0) return
    event.preventDefault()
    onChord(index)
  }

  function handleContextMenu(event: MouseEvent<HTMLButtonElement>): void {
    event.preventDefault()
    clearLongPress()
    if (terminal) return
    if (longPressFired.current) {
      longPressFired.current = false
      return
    }
    if (Date.now() < suppressClickUntil.current) return
    if (pointerType.current !== 'mouse') {
      suppressClickUntil.current = Date.now() + 400
    }
    onMark(index)
  }

  function handleAuxClick(event: MouseEvent<HTMLButtonElement>): void {
    if (event.button !== 1) return
    event.preventDefault()
    if (terminal) return
    onChord(index)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (ARROW_KEYS.includes(event.key as ArrowKey)) {
      event.preventDefault()
      onNavigate(index, event.key as ArrowKey)
      return
    }
    if (event.key === 'f' || event.key === 'F') {
      event.preventDefault()
      onMark(index)
      return
    }
    if (event.key === 'c' || event.key === 'C') {
      event.preventDefault()
      onChord(index)
    }
  }

  const position = `第 ${row + 1} 行第 ${col + 1} 列`
  let stateLabel = '未翻开'
  if (revealed) {
    if (cell.mine) {
      stateLabel = exploded ? '踩中的地雷' : '地雷'
    } else if (cell.adjacent > 0) {
      stateLabel = `数字 ${cell.adjacent}`
    } else {
      stateLabel = '空白'
    }
  } else if (wrongFlag) {
    stateLabel = '插错的旗帜'
  } else if (flagged) {
    stateLabel = '已插旗'
  } else if (question) {
    stateLabel = '问号'
  }

  let content: ReactNode = null
  if (flagged) {
    content = <FlagIcon className="cell-flag-icon" />
  } else if (question) {
    content = <span className="cell-question">?</span>
  } else if (revealed) {
    if (cell.mine) {
      content = <MineIcon className="cell-mine-icon" />
    } else if (cell.adjacent > 0) {
      content = <span className="cell-number">{cell.adjacent}</span>
    }
  }

  const classes = ['cell', `cell--${cell.state}`]
  if (revealed && cell.adjacent > 0) classes.push(`cell--n${cell.adjacent}`)
  if (revealed && cell.adjacent === 0 && !cell.mine) classes.push('cell--blank')
  if (exploded) classes.push('cell--exploded')
  if (wrongFlag) classes.push('cell--wrong')
  if (autoFlag) classes.push('cell--auto-flag')

  return (
    <button
      type="button"
      className={classes.join(' ')}
      data-cell-index={index}
      aria-label={`${position}，${stateLabel}`}
      aria-disabled={terminal}
      tabIndex={tabbable ? 0 : -1}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      onAuxClick={handleAuxClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      onFocus={() => onFocusCell(index)}
    >
      {content}
    </button>
  )
})
