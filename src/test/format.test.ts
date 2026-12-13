import { describe, expect, it } from 'vitest'
import { formatCounter, formatDateTime, formatTime } from '../game/format'
import { createSeededRng, sampleIndices } from '../game/random'

describe('显示格式化', () => {
  it('计时始终三位并封顶 999', () => {
    expect(formatTime(0)).toBe('000')
    expect(formatTime(7)).toBe('007')
    expect(formatTime(999)).toBe('999')
    expect(formatTime(1234)).toBe('999')
    expect(formatTime(-5)).toBe('000')
    expect(formatTime(12.9)).toBe('012')
  })

  it('完成时间格式化为本地可读时间，非法值回退', () => {
    expect(formatDateTime('2026-01-01T00:00:00.000Z')).toMatch(/2026/)
    expect(formatDateTime('not-a-date')).toBe('--')
  })

  it('剩余雷数支持负数', () => {
    expect(formatCounter(10)).toBe('010')
    expect(formatCounter(0)).toBe('000')
    expect(formatCounter(-1)).toBe('-01')
    expect(formatCounter(-123)).toBe('-99')
    expect(formatCounter(1234)).toBe('999')
  })
})

describe('随机源', () => {
  it('相同种子产生相同序列', () => {
    const a = createSeededRng(2026)
    const b = createSeededRng(2026)
    const seqA = Array.from({ length: 10 }, () => a())
    const seqB = Array.from({ length: 10 }, () => b())
    expect(seqA).toEqual(seqB)
    expect(seqA.every((value) => value >= 0 && value < 1)).toBe(true)
  })

  it('不同种子产生不同序列', () => {
    const a = Array.from({ length: 5 }, createSeededRng(1))
    const b = Array.from({ length: 5 }, createSeededRng(2))
    expect(a).not.toEqual(b)
  })

  it('sampleIndices 不重复且不越界', () => {
    const pool = Array.from({ length: 20 }, (_, index) => index)
    const sample = sampleIndices(pool, 7, createSeededRng(9))
    expect(sample).toHaveLength(7)
    expect(new Set(sample).size).toBe(7)
    for (const value of sample) {
      expect(pool).toContain(value)
    }
  })

  it('抽取数量超池大小时返回整个池的乱序副本', () => {
    const pool = [1, 2, 3]
    const sample = sampleIndices(pool, 10, createSeededRng(1))
    expect(sample).toHaveLength(3)
    expect([...sample].sort()).toEqual(pool)
    expect(pool).toEqual([1, 2, 3])
  })

  it('随机源返回 1 时也不越界', () => {
    const pool = [5, 6, 7]
    const sample = sampleIndices(pool, 2, () => 1)
    expect(sample).toHaveLength(2)
    expect(sample.every((value) => pool.includes(value))).toBe(true)
  })
})
