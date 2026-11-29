import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CUSTOM_LIMITS, maxMines, validateCustom } from '../game/config'
import type { BoardConfig } from '../game/types'

interface CustomDialogProps {
  open: boolean
  initial: BoardConfig
  onClose: () => void
  onConfirm: (config: BoardConfig) => void
}

export function CustomDialog({ open, initial, onClose, onConfirm }: CustomDialogProps) {
  const [rows, setRows] = useState(String(initial.rows))
  const [cols, setCols] = useState(String(initial.cols))
  const [mines, setMines] = useState(String(initial.mines))
  const [submitted, setSubmitted] = useState(false)
  const rowsRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setRows(String(initial.rows))
    setCols(String(initial.cols))
    setMines(String(initial.mines))
    setSubmitted(false)
    const timer = window.setTimeout(() => {
      rowsRef.current?.focus()
      rowsRef.current?.select()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [open, initial.rows, initial.cols, initial.mines])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  const config: BoardConfig = {
    rows: Number(rows),
    cols: Number(cols),
    mines: Number(mines),
  }
  const validation = validateCustom(config)
  const showErrors = submitted || rows !== String(initial.rows) || cols !== String(initial.cols) || mines !== String(initial.mines)
  const rowsValid = Number.isInteger(config.rows) && config.rows >= CUSTOM_LIMITS.minRows && config.rows <= CUSTOM_LIMITS.maxRows
  const colsValid = Number.isInteger(config.cols) && config.cols >= CUSTOM_LIMITS.minCols && config.cols <= CUSTOM_LIMITS.maxCols
  const limit = rowsValid && colsValid ? maxMines(config.rows, config.cols) : null

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    setSubmitted(true)
    if (!validation.ok) return
    onConfirm(config)
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="modal-card custom-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-title"
        aria-describedby="custom-desc"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-heading">
          <div>
            <h2 id="custom-title">自定义棋盘</h2>
            <p id="custom-desc" className="modal-sub">
              调整行列与雷数，开始一局属于你的挑战。
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭自定义棋盘对话框">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="custom-rows">行数</label>
              <input
                ref={rowsRef}
                id="custom-rows"
                type="number"
                inputMode="numeric"
                min={CUSTOM_LIMITS.minRows}
                max={CUSTOM_LIMITS.maxRows}
                value={rows}
                onChange={(event) => setRows(event.target.value)}
                aria-invalid={showErrors && Boolean(validation.errors.rows)}
                aria-describedby={validation.errors.rows ? 'custom-rows-error' : undefined}
              />
              {showErrors && validation.errors.rows ? (
                <span className="field-error" id="custom-rows-error">
                  {validation.errors.rows}
                </span>
              ) : (
                <span className="field-hint">
                  {CUSTOM_LIMITS.minRows}–{CUSTOM_LIMITS.maxRows}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="custom-cols">列数</label>
              <input
                id="custom-cols"
                type="number"
                inputMode="numeric"
                min={CUSTOM_LIMITS.minCols}
                max={CUSTOM_LIMITS.maxCols}
                value={cols}
                onChange={(event) => setCols(event.target.value)}
                aria-invalid={showErrors && Boolean(validation.errors.cols)}
                aria-describedby={validation.errors.cols ? 'custom-cols-error' : undefined}
              />
              {showErrors && validation.errors.cols ? (
                <span className="field-error" id="custom-cols-error">
                  {validation.errors.cols}
                </span>
              ) : (
                <span className="field-hint">
                  {CUSTOM_LIMITS.minCols}–{CUSTOM_LIMITS.maxCols}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="custom-mines">雷数</label>
              <input
                id="custom-mines"
                type="number"
                inputMode="numeric"
                min={CUSTOM_LIMITS.minMines}
                max={limit ?? undefined}
                value={mines}
                onChange={(event) => setMines(event.target.value)}
                aria-invalid={showErrors && Boolean(validation.errors.mines)}
                aria-describedby={validation.errors.mines ? 'custom-mines-error' : undefined}
              />
              {showErrors && validation.errors.mines ? (
                <span className="field-error" id="custom-mines-error">
                  {validation.errors.mines}
                </span>
              ) : (
                <span className="field-hint">
                  {limit === null ? '先填写行数与列数' : `最多 ${limit} 颗`}
                </span>
              )}
            </div>
          </div>

          <div className="custom-preview" aria-live="polite">
            <span className="custom-preview-dot" aria-hidden="true" />
            {validation.ok
              ? `${config.rows} × ${config.cols} 棋盘 · ${config.mines} 颗雷 · 首击安全`
              : '请修正上方参数后再开始游戏'}
          </div>

          <div className="modal-actions">
            <button type="button" className="button button--ghost" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="button button--primary" disabled={!validation.ok}>
              开始游戏
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
