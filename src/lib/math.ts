export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => t * t * (3 - 2 * t)
export const between = (v: number, from: number, to: number) => clamp((v - from) / (to - from))
export const damp = (from: number, to: number, rate: number, dt: number) => mix(from, to, 1 - Math.exp(-rate * dt))

export function countWithin(sorted: number[], from: number, to: number) {
  const below = (limit: number) => {
    let low = 0
    let high = sorted.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (sorted[mid] < limit) low = mid + 1
      else high = mid
    }
    return low
  }
  return below(to) - below(from)
}
