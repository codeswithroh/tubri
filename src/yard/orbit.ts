import { Vector3 } from 'three'
import { clamp } from '../lib/math'
import type { Spot } from '../scene/layout'
import type { View } from '../scene/stage'

const NEAR = 16
const FAR = 150
const LOWEST = 0.1
const HIGHEST = 1.35
const SHEET_BELOW = 900
const HOME = { turn: 0, tilt: 0.62, distance: 96, x: 0, z: 0, height: 5 }

export class Orbit {
  private pose = { ...HOME }
  private pointers = new Map<number, { x: number; y: number }>()
  private travelled = 0
  idle = 0

  constructor(surface: HTMLElement) {
    surface.addEventListener('pointerdown', (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      this.travelled = 0
    })
    addEventListener('pointerup', (e) => this.pointers.delete(e.pointerId))
    addEventListener('pointercancel', (e) => this.pointers.delete(e.pointerId))
    addEventListener('pointermove', this.drag)
    surface.addEventListener('wheel', this.wheel, { passive: false })
  }

  get wasDragged() {
    return this.travelled > 6
  }

  private spread() {
    const [a, b] = [...this.pointers.values()]
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  private drag = (e: PointerEvent) => {
    const from = this.pointers.get(e.pointerId)
    if (!from) return
    const before = this.spread()
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y]
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    this.travelled += Math.abs(dx) + Math.abs(dy)
    this.idle = 0
    if (before) return this.zoom(before / Math.max(1, this.spread()))
    this.pose.turn -= dx * 0.005
    this.pose.tilt = clamp(this.pose.tilt + dy * 0.004, LOWEST, HIGHEST)
  }

  private wheel = (e: WheelEvent) => {
    e.preventDefault()
    this.idle = 0
    this.zoom(Math.exp(e.deltaY * 0.0012))
  }

  zoom(by: number) {
    this.pose.distance = clamp(this.pose.distance * by, NEAR, FAR)
  }

  home() {
    const wide = innerWidth > innerHeight
    this.pose = { ...HOME, turn: this.pose.turn, distance: wide ? HOME.distance : FAR - 20 }
  }

  visit(spot: Spot, height: number) {
    const distance = 24 + height * 1.5
    const sheetRoom = innerWidth > SHEET_BELOW ? 0 : distance * 0.24
    this.pose = { turn: Math.atan2(spot.x, spot.z), tilt: 0.2, distance, x: spot.x, z: spot.z, height: height * 0.48 - sheetRoom }
    this.idle = 0
  }

  view(dt: number, sideRoom: number): View {
    this.idle += dt
    if (this.idle > 4 && !this.pointers.size) this.pose.turn += dt * 0.035
    const { turn, tilt, distance, x, z, height } = this.pose
    const flat = Math.cos(tilt) * distance
    const shift = sideRoom * distance
    const [sx, sz] = [Math.cos(turn) * shift, -Math.sin(turn) * shift]
    return {
      eye: new Vector3(x + Math.sin(turn) * flat + sx, height + Math.sin(tilt) * distance, z + Math.cos(turn) * flat + sz),
      target: new Vector3(x + sx, height, z + sz),
    }
  }
}
