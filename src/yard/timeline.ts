import { dayLabel, dayOf, daysIn, MINUTES_PER_DAY, monthLabel, monthStarts } from '../lib/calendar'
import { clamp } from '../lib/math'
import type { Year } from '../lib/types'
import { el } from '../ui/dom'
import { icon } from '../ui/icons'

const YEAR_SECONDS = 40

export class Timeline {
  readonly root: HTMLElement
  day = -1
  onTouch: () => void = () => {}
  private playing = false
  private range = el('input', { type: 'range', min: 0, step: 0.05, 'aria-label': 'Day of the year' })
  private bars = el('div', { cls: 'bars', 'aria-hidden': 'true' })
  private months = el('div', { cls: 'months', 'aria-hidden': 'true' })
  private play = el('button', { cls: 'round', type: 'button', title: 'Play the year (space)', onclick: () => this.toggle() })
  private label = el('output', { cls: 'day-label' })
  private last = 365
  private year = 2026

  constructor() {
    this.root = el('div', { cls: 'timeline' }, this.play, el('div', { cls: 'track' }, this.bars, this.range, this.months), this.label)
    this.range.addEventListener('input', () => {
      this.playing = false
      this.set(Number(this.range.value))
      this.onTouch()
    })
    this.draw()
  }

  load(year: Year) {
    this.year = year.year
    this.last = daysIn(year.year)
    this.range.max = String(this.last)
    const counts = new Array<number>(this.last).fill(0)
    year.pots.forEach((p) => p.sparks.forEach((s) => counts[dayOf(s.minute)]++))
    const peak = Math.max(...counts)
    this.bars.replaceChildren(...counts.map((c) => el('i', { style: `--h:${c ? 0.1 + 0.9 * Math.sqrt(c / peak) : 0}` })))
    this.months.replaceChildren(...monthStarts(year.year).map((d) => el('span', { style: `left:${(d / this.last) * 100}%` }, monthLabel(d * MINUTES_PER_DAY, year.year).slice(0, 3))))
  }

  toggle() {
    this.playing = !this.playing
    if (this.playing && this.day >= this.last - 0.1) this.day = 0
    if (this.day < 0) this.day = 0
    this.draw()
    this.onTouch()
  }

  stop() {
    this.playing = false
    this.draw()
  }

  set(day: number) {
    this.day = clamp(day, 0, this.last - 0.01)
    this.draw()
  }

  tick(dt: number) {
    if (!this.playing) return
    this.set(this.day + (this.last / YEAR_SECONDS) * dt)
    if (this.day >= this.last - 0.02) this.stop()
  }

  private draw() {
    const icons = this.playing ? 'pause' : 'play'
    if (this.play.dataset.icon !== icons) {
      this.play.dataset.icon = icons
      this.play.replaceChildren(icon(icons))
    }
    this.play.setAttribute('aria-label', this.playing ? 'Pause' : 'Play the year')
    this.range.value = String(Math.max(0, this.day))
    this.root.style.setProperty('--at', String(Math.max(0, this.day) / this.last))
    this.label.textContent = this.day < 0 ? 'All year' : dayLabel(dayOf(this.day * MINUTES_PER_DAY) * MINUTES_PER_DAY, this.year)
  }
}
