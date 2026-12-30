import { MINUTES_PER_DAY, dayOf } from './calendar'
import { Hand, type Pot, type Spark, type Year } from './types'

export interface PotStats {
  index: number
  pot: Pot
  first: number
  last: number
  days: number
  tally: Record<Hand, number>
}

const tallyHands = (sparks: Spark[]) => {
  const tally: Record<Hand, number> = { [Hand.Solo]: 0, [Hand.WithClaude]: 0, [Hand.Stranger]: 0 }
  for (const { hand } of sparks) tally[hand]++
  return tally
}

export const statsOf = (pot: Pot, index: number): PotStats => ({
  index,
  pot,
  first: pot.sparks[0].minute / MINUTES_PER_DAY,
  last: pot.sparks[pot.sparks.length - 1].minute / MINUTES_PER_DAY,
  days: new Set(pot.sparks.map((s) => dayOf(s.minute))).size,
  tally: tallyHands(pot.sparks),
})

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

const most = <T>(items: T[], score: (item: T) => number) => items.reduce((best, item) => (score(item) > score(best) ? item : best))

function busiestDay(year: Year) {
  const counts = new Map<number, number>()
  for (const pot of year.pots) for (const { minute } of pot.sparks) counts.set(dayOf(minute), (counts.get(dayOf(minute)) ?? 0) + 1)
  const [day, sparks] = most([...counts], ([, count]) => count)
  return { day, sparks, active: counts.size }
}

export interface Summary {
  all: PotStats[]
  sparks: number
  tally: Record<Hand, number>
  medianDays: number
  oneDay: number
  contest: number
  tallest: PotStats
  longest: PotStats
  brightest: PotStats
  busiest: ReturnType<typeof busiestDay>
}

export function summarise(year: Year): Summary {
  const all = year.pots.map(statsOf)
  return {
    all,
    sparks: all.reduce((sum, s) => sum + s.pot.sparks.length, 0),
    tally: tallyHands(year.pots.flatMap((p) => p.sparks)),
    medianDays: median(all.map((s) => s.days)),
    oneDay: all.filter((s) => s.days === 1).length,
    contest: all.filter((s) => s.pot.contest).length,
    tallest: most(all, (s) => s.pot.sparks.length),
    longest: most(all, (s) => s.days),
    brightest: most(all, (s) => s.pot.stars),
    busiest: busiestDay(year),
  }
}
