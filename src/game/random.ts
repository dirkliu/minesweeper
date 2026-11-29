import type { Rng } from './types'

/** 默认随机源 */
export const defaultRng: Rng = Math.random

/** mulberry32：小而快的可复现随机源，用于测试与回放。 */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 从池中不重复抽取 count 个元素（部分 Fisher–Yates）。
 * 返回新数组，不修改入参；count 超过池大小时返回整个池的乱序副本。
 */
export function sampleIndices(pool: readonly number[], count: number, rng: Rng): number[] {
  const copy = [...pool]
  const take = Math.max(0, Math.min(Math.floor(count), copy.length))
  for (let i = 0; i < take; i += 1) {
    const remaining = copy.length - i
    const offset = Math.min(remaining - 1, Math.max(0, Math.floor(rng() * remaining)))
    const j = i + offset
    const tmp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = tmp
  }
  return copy.slice(0, take)
}
