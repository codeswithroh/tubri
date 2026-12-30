import { daysIn } from '../lib/calendar'
import type { PotStats, Summary } from '../lib/year'

export interface Spot {
  x: number
  z: number
}

export type LayoutName = 'calendar' | 'height' | 'burn'

const RING = 34
const LANES = [0, 4.2, -4.2, 8.4, -8.4, 12.6, -12.6, 16.8, -16.8]
const CLEARANCE = 3.6
const ROW_GAP = 5
const POT_GAP = 3.7
const FIRST_ROW = 11

export const DISC = 62
export const angleOf = (day: number, year: number) => (day / daysIn(year)) * Math.PI * 2

export const onRing = (day: number, year: number, radius = RING): Spot => {
  const angle = angleOf(day, year)
  return { x: Math.sin(angle) * radius, z: Math.cos(angle) * radius }
}

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)

function calendar(all: PotStats[], year: number): Spot[] {
  const placed: Spot[] = []
  for (const { first } of all) {
    const options = LANES.map((lane) => onRing(first, year, RING + lane))
    const roomiest = (spot: Spot) => Math.min(Infinity, ...placed.map((p) => apart(p, spot)))
    placed.push(options.find((spot) => roomiest(spot) >= CLEARANCE) ?? options.reduce((a, b) => (roomiest(b) > roomiest(a) ? b : a)))
  }
  return placed
}

function ranked(all: PotStats[], score: (s: PotStats) => number): Spot[] {
  const spots: Spot[] = new Array(all.length)
  const order = [...all].sort((a, b) => score(b) - score(a))
  let row = 0
  let used = 0
  for (const { index } of order) {
    const radius = FIRST_ROW + row * ROW_GAP
    const seats = Math.floor((Math.PI * 2 * radius) / POT_GAP)
    const angle = (used / seats) * Math.PI * 2
    spots[index] = { x: Math.sin(angle) * radius, z: Math.cos(angle) * radius }
    if (++used >= seats) {
      row++
      used = 0
    }
  }
  return spots
}

export const LAYOUTS: Record<LayoutName, (summary: Summary, year: number) => Spot[]> = {
  calendar: (s, year) => calendar(s.all, year),
  height: (s) => ranked(s.all, (p) => p.pot.sparks.length),
  burn: (s) => ranked(s.all, (p) => p.days * 1000 + p.pot.sparks.length),
}

export const heightOf = (sparks: number) => 4 + Math.min(26, Math.sqrt(sparks) * 2.1)
