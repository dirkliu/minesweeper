import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { coordsOf, isTerminal } from '../game/board'
import type { GameState } from '../game/types'
import { Cell } from './Cell'
import type { ArrowKey } from './Cell'

const MIN_CELL_SIZE = 18
const MAX_CELL_SIZE = 38
const CELL_GAP = 4

interface GameBoardProps {
  state: GameState
  flagMode: boolean
  onReveal: (index: number) => void
  onMark: (index: number) => void
  onChord: (index: number) => void
}

function useCellSize(cols: number) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [cellSize, setCellSize] = useState(30)

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const update = () => {
      const width = viewport.clientWidth
      if (!width) return
      const available = width - CELL_GAP * (cols - 1)
      const next = Math.max(
        MIN_CELL_SIZE,
        Math.min(MAX_CELL_SIZE, Math.floor(available / cols)),
      )
      setCellSize((current) => (current === next ? current : next))
    }

    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [cols])

  return { viewportRef, cellSize }
}

export function GameBoard({ state, flagMode, onReveal, onMark, onChord }: GameBoardProps) {
  const { config } = state
  const { viewportRef, cellSize } = useCellSize(config.cols)
  const boardRef = useRef<HTMLDivElement>(null)
  const [focusIndex, setFocusIndex] = useState(0)
  const terminal = isTerminal(state)
  const safeFocus = Math.min(focusIndex, Math.max(0, state.cells.length - 1))

  useEffect(() => {
    setFocusIndex(0)
  }, [config.rows, config.cols])

  const handleFocusCell = useCallback((index: number) => {
    setFocusIndex(index)
  }, [])

  const handleNavigate = useCallback(
    (index: number, key: ArrowKey) => {
      const row = Math.floor(index / config.cols)
      const col = index % config.cols
      let targetRow = row
      let targetCol = col

      if (key === 'ArrowUp') targetRow -= 1
      if (key === 'ArrowDown') targetRow += 1
      if (key === 'ArrowLeft') targetCol -= 1
      if (key === 'ArrowRight') targetCol += 1

      if (targetRow < 0 || targetRow >= config.rows) return
      if (targetCol < 0 || targetCol >= config.cols) return

      const target = targetRow * config.cols + targetCol
      setFocusIndex(target)
      const next = boardRef.current?.querySelector<HTMLButtonElement>(
        `[data-cell-index="${target}"]`,
      )
      next?.focus()
    },
    [config.cols, config.rows],
  )

  const style = {
    '--cols': config.cols,
    '--rows': config.rows,
    '--cell-size': `${cellSize}px`,
  } as CSSProperties

  return (
    <div className="board-viewport" ref={viewportRef}>
      <div
        className="board"
        ref={boardRef}
        style={style}
        role="group"
        aria-label={`扫雷棋盘，${config.rows} 行 ${config.cols} 列`}
        aria-disabled={terminal}
      >
        {state.cells.map((cell, index) => {
          const { row, col } = coordsOf(config, index)
          return (
            <Cell
              key={index}
              cell={cell}
              index={index}
              row={row}
              col={col}
              status={state.status}
              exploded={state.status === 'lost' && state.explodedIndex === index}
              flagMode={flagMode}
              tabbable={index === safeFocus}
              onReveal={onReveal}
              onMark={onMark}
              onChord={onChord}
              onFocusCell={handleFocusCell}
              onNavigate={handleNavigate}
            />
          )
        })}
      </div>
    </div>
  )
}
