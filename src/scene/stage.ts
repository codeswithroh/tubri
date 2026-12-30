import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { MINUTES_PER_DAY } from '../lib/calendar'
import { clamp, countWithin, damp, ease, mix } from '../lib/math'
import type { Hand, Year } from '../lib/types'
import { summarise, type Summary } from '../lib/year'
import { FLIGHT_DAYS, LOOP_FLIGHT, LOOP_SECONDS, makeClock } from './clock'
import { Figure } from './figure'
import { Ground } from './ground'
import { heightOf, LAYOUTS, type LayoutName, type Spot } from './layout'
import { Pots } from './pots'
import { seedOf, Sparks } from './sparks'

export interface View {
  eye: Vector3
  target: Vector3
}

export interface SparkHit {
  pot: number
  order: number
  hand: Hand
  x: number
  y: number
}

export interface Label {
  pot: number
  x: number
  y: number
  heat: number
}

const FOV = 38
const MOVE_SECONDS = 1.3
const SPARK_REACH = 20
const POT_REACH = 34
const modulo = (v: number, by: number) => ((v % by) + by) % by

export class Stage {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(FOV, 1, 0.5, 400)
  readonly renderer: WebGLRenderer
  readonly clock = makeClock()
  summary!: Summary
  year!: Year
  heats: number[] = []
  onFrame: (dt: number) => void = () => {}

  private pots!: Pots
  private sparks!: Sparks
  private ground = new Ground(this.clock)
  private figure = new Figure()
  private spots: Spot[] = []
  private from: Spot[] = []
  private to: Spot[] = []
  private moving = 1
  private shown: number[] = []
  private wanted: number[] = []
  private days: number[][] = []
  private glow: number[] = []
  private sparkStarts: number[] = []
  private target = new Vector3(0, 4, 0)
  private last = 0
  private probe = new Vector3()
  private aim: View = { eye: new Vector3(0, 19, 74), target: new Vector3(0, 6, 0) }
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setClearAlpha(0)
    this.scene.add(this.ground.mesh, this.figure.group)
    this.camera.position.copy(this.aim.eye)
    addEventListener('resize', () => this.resize())
  }

  get size() {
    return { width: this.canvas.clientWidth, height: this.canvas.clientHeight }
  }

  load(year: Year) {
    if (this.pots) {
      this.scene.remove(this.pots.mesh, this.sparks.points)
      for (const { geometry, material } of [this.pots.mesh, this.sparks.points]) {
        geometry.dispose()
        ;[material].flat().forEach((m) => m.dispose())
      }
    }
    this.year = year
    this.summary = summarise(year)
    this.pots = new Pots(this.summary, this.clock)
    this.sparks = new Sparks(this.summary, this.pots, this.clock, innerWidth < 700 ? 16 : 40)
    this.scene.add(this.pots.mesh, this.sparks.points)
    this.days = year.pots.map((p) => p.sparks.map((s) => s.minute / MINUTES_PER_DAY))
    this.glow = year.pots.map((p) => 0.75 + Math.log10(1 + p.stars) * 0.45)
    let running = 0
    this.sparkStarts = year.pots.map((p) => (running += p.sparks.length) - p.sparks.length)
    this.heats = year.pots.map(() => 0)
    this.shown = year.pots.map(() => 1)
    this.wanted = year.pots.map(() => 1)
    this.spots = LAYOUTS.calendar(this.summary, year.year)
    this.from = this.to = this.spots
    this.moving = 1
    this.spots.forEach((spot, i) => {
      this.pots.place(i, spot)
      this.pots.setShown(i, 1)
    })
    this.resize()
  }

  arrange(name: LayoutName) {
    this.from = this.spots.map((s) => ({ ...s }))
    this.to = LAYOUTS[name](this.summary, this.year.year)
    this.moving = 0
  }

  show(keep: (index: number) => boolean) {
    this.wanted = this.year.pots.map((_, i) => (keep(i) ? 1 : 0))
  }

  isShown = (index: number) => this.wanted[index] > 0
  spotOf = (index: number) => this.to[index]
  heightOf = (index: number) => heightOf(this.year.pots[index].sparks.length)

  set pick(index: number) {
    this.pots.picked.value = index
  }

  set byHand(on: boolean) {
    this.sparks.byHand.value = on ? 1 : 0
  }

  look(view: View, snap = false) {
    this.aim = view
    if (snap) {
      this.camera.position.copy(view.eye)
      this.target.copy(view.target)
    }
  }

  resize() {
    const { width, height } = this.size
    if (!width || !height) return
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.6 : 1.75))
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.fov = width < height ? FOV * 1.5 : FOV
    this.camera.updateProjectionMatrix()
    this.sparks?.resize(this.renderer.domElement.height, this.camera.fov)
  }

  start() {
    this.last = performance.now()
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      this.step(dt)
    })
  }

  private step(dt: number) {
    if (!this.still || this.clock.uAll.value > 0 || this.clock.uFocus.value >= 0) this.clock.uClock.value += dt
    this.onFrame(dt)
    this.movePots(dt)
    this.warm(dt)
    this.camera.position.set(
      damp(this.camera.position.x, this.aim.eye.x, 6, dt),
      damp(this.camera.position.y, this.aim.eye.y, 6, dt),
      damp(this.camera.position.z, this.aim.eye.z, 6, dt),
    )
    this.target.lerp(this.aim.target, 1 - Math.exp(-6 * dt))
    this.camera.lookAt(this.target)
    this.figure.face(this.camera)
    this.renderer.render(this.scene, this.camera)
  }

  private movePots(dt: number) {
    if (this.moving < 1) {
      this.moving = Math.min(1, this.moving + dt / MOVE_SECONDS)
      const t = ease(this.moving)
      this.spots = this.from.map((a, i) => ({ x: mix(a.x, this.to[i].x, t), z: mix(a.z, this.to[i].z, t) }))
      this.spots.forEach((spot, i) => this.pots.place(i, spot))
    }
    this.shown.forEach((value, i) => {
      if (Math.abs(value - this.wanted[i]) < 0.002) return
      this.shown[i] = damp(value, this.wanted[i], 9, dt)
      this.pots.setShown(i, this.shown[i])
    })
  }

  private isLooping = (index: number) => this.clock.uAll.value > 0.5 || this.clock.uFocus.value === index

  private warm(dt: number) {
    const day = this.clock.uDay.value
    this.year.pots.forEach((_, i) => {
      const pouring = this.clock.uFocus.value === i ? 1 : this.clock.uPour.value
      const burning = this.isLooping(i) ? 5 * pouring : countWithin(this.days[i], day - FLIGHT_DAYS * 0.6, day + 0.02)
      const goal = this.isShown(i) ? clamp(Math.sqrt(burning) * 0.36) : 0
      this.heats[i] = damp(this.heats[i], goal, 8, dt)
      this.pots.setHeat(i, this.heats[i])
    })
    const lit = this.spots.map((spot, i) => ({ ...spot, heat: this.heats[i] * this.glow[i] })).filter((s) => s.heat > 0.02)
    this.ground.light(lit)
  }

  private ageOf(pot: number, order: number) {
    if (this.isLooping(pot)) {
      const rank = order / this.days[pot].length
      return modulo(this.clock.uClock.value - rank * LOOP_SECONDS, LOOP_SECONDS) / LOOP_FLIGHT
    }
    return (this.clock.uDay.value - this.days[pot][order]) / FLIGHT_DAYS
  }

  private toScreen(x: number, y: number, z: number) {
    const { width, height } = this.size
    this.probe.set(x, y, z).project(this.camera)
    return { x: (this.probe.x * 0.5 + 0.5) * width, y: (0.5 - this.probe.y * 0.5) * height, visible: this.probe.z < 1 }
  }

  sparkAt(px: number, py: number): SparkHit | null {
    let best: SparkHit | null = null
    let reach = SPARK_REACH
    this.year.pots.forEach((pot, i) => {
      if (!this.isShown(i)) return
      const height = this.heightOf(i)
      pot.sparks.forEach(({ hand }, order) => {
        const age = this.ageOf(i, order)
        if (age < 0 || age > 0.95) return
        const [peak, turn, wide] = seedOf(this.sparkStarts[i] + order)
        const spread = (0.1 + 0.9 * wide) * height * 0.24 * (age * 0.75 + age * age * 0.6)
        const angle = turn * 6.28318
        const y = 1.9 + 4 * age * (1 - age) * mix(0.55, 1, peak) * height - age * age * 1.7
        const at = this.toScreen(this.spots[i].x + Math.cos(angle) * spread, y, this.spots[i].z + Math.sin(angle) * spread)
        const away = Math.hypot(at.x - px, at.y - py)
        if (at.visible && away < reach) {
          reach = away
          best = { pot: i, order, hand, x: at.x, y: at.y }
        }
      })
    })
    return best
  }

  potAt(px: number, py: number): number {
    let best = -1
    let reach = POT_REACH
    this.spots.forEach((spot, i) => {
      if (!this.isShown(i)) return
      const at = this.toScreen(spot.x, 1, spot.z)
      const away = Math.hypot(at.x - px, at.y - py)
      if (at.visible && away < reach) {
        reach = away
        best = i
      }
    })
    return best
  }

  labels(limit: number, always = -1): Label[] {
    return this.heats
      .map((heat, pot) => ({ pot, heat: pot === always ? 2 : heat }))
      .filter((l) => l.heat > 0.25)
      .sort((a, b) => b.heat - a.heat)
      .slice(0, limit)
      .map((l) => ({ ...l, ...this.toScreen(this.spots[l.pot].x, -0.4, this.spots[l.pot].z) }))
      .filter((l) => l.visible)
  }

  picture(): string {
    this.renderer.render(this.scene, this.camera)
    return this.canvas.toDataURL('image/png')
  }
}
