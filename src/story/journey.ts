import { Vector3 } from 'three'
import { dayOf, daysIn } from '../lib/calendar'
import { between, clamp, ease, mix } from '../lib/math'
import type { Year } from '../lib/types'
import { angleOf } from '../scene/layout'
import type { Stage, View } from '../scene/stage'
import { MOMENTS } from './moments'

const QUIET = 0.22
const BUSY = 0.8
const HOLD = 7
const HOLD_WIDTH = 1.6

export class Pace {
  private reached: number[] = [0]

  constructor(year: Year) {
    const active = new Set(year.pots.flatMap((p) => p.sparks.map((s) => dayOf(s.minute))))
    for (let day = 0; day < daysIn(year.year); day++) {
      const hold = MOMENTS.reduce((sum, m) => sum + Math.exp(-(((day - m.day - 0.6) / HOLD_WIDTH) ** 2)), 0)
      this.reached.push(this.reached[day] + (active.has(day) ? BUSY : QUIET) + hold * HOLD)
    }
  }

  dayAt(progress: number) {
    const goal = clamp(progress) * this.reached[this.reached.length - 1]
    let day = this.reached.findIndex((r) => r > goal) - 1
    if (day < 0) day = this.reached.length - 2
    return day + between(goal, this.reached[day], this.reached[day + 1])
  }
}

const view = (eye: Vector3, target: Vector3): View => ({ eye, target })
const blend = (a: View, b: View, t: number): View => view(a.eye.clone().lerp(b.eye, ease(t)), a.target.clone().lerp(b.target, ease(t)))
const narrow = () => innerWidth < innerHeight

const hero = () => (narrow() ? view(new Vector3(-85, 27, 35), new Vector3(0, 15, 0)) : view(new Vector3(-76, 17, 31), new Vector3(0, 14.5, 0)))
const above = () => (narrow() ? view(new Vector3(0, 104, 104), new Vector3(0, 9, 0)) : view(new Vector3(0, 60, 84), new Vector3(0, 13, 0)))

function beside(stage: Stage, index: number): View {
  const { x, z } = stage.spotOf(index)
  const out = 1 / Math.hypot(x, z)
  const away = narrow() ? 21 : 15
  const side = narrow() ? 0 : -5.4
  const [ux, uz] = [x * out, z * out]
  return view(new Vector3(x + ux * away + uz * side, 4.6, z + uz * away - ux * side), new Vector3(x + uz * side, narrow() ? -1 : 6.6, z - ux * side))
}

function walking(day: number, year: number): View {
  const angle = angleOf(day, year) - (narrow() ? 0.06 : 0.27)
  const outside = narrow() ? 82 : 66
  const inside = 17
  const [x, z] = [Math.sin(angle), Math.cos(angle)]
  return view(new Vector3(x * outside, narrow() ? 15 : 10.5, z * outside), new Vector3(x * inside, 9.5, z * inside))
}

export type BeatName = 'hero' | 'craft' | 'walk' | 'verdict' | 'chain' | 'yours'

export interface Beat {
  name: BeatName
  progress: number
}

interface Cue {
  night: number
  day: number
  all: boolean
  view: View
}

export function direct(stage: Stage, { name, progress }: Beat, pace: Pace, star: number) {
  const { year } = stage.year
  const last = daysIn(year) - 0.5
  const day = Math.min(pace.dayAt(progress), last)
  const finale = { night: 1, day: last, all: true, view: above() }
  const cues: Record<BeatName, () => Cue> = {
    hero: () => ({ night: ease(between(progress, 0.45, 1)), day: -10, all: false, view: blend(hero(), beside(stage, star), between(progress, 0.3, 1)) }),
    craft: () => ({ night: 1, day: -10, all: false, view: blend(beside(stage, star), walking(0, year), between(progress, 0.78, 1)) }),
    walk: () => ({ night: 1, day, all: false, view: blend(walking(day, year), above(), between(progress, 0.965, 1)) }),
    verdict: () => finale,
    chain: () => ({ ...finale, night: mix(1, 0.85, ease(progress)) }),
    yours: () => ({ ...finale, night: 0.85, view: blend(above(), hero(), between(progress, 0, 0.8)) }),
  }
  const cue = cues[name]()
  stage.clock.uNight.value = cue.night
  stage.clock.uDay.value = cue.day
  stage.clock.uAll.value = cue.all ? 1 : 0
  stage.look(cue.view)
}
