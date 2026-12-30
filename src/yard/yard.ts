import type { NoteReader } from '../lib/archive'
import { pack, toUrlText } from '../lib/codec'
import type { Year } from '../lib/types'
import type { LayoutName } from '../scene/layout'
import type { Stage } from '../scene/stage'
import { askForm } from '../ui/ask'
import { el, number, plural } from '../ui/dom'
import { handsBar } from '../ui/hands'
import { icon, type IconName } from '../ui/icons'
import { savePoster } from '../ui/poster'
import { toast } from '../ui/toast'
import { Drawer } from './drawer'
import { Orbit } from './orbit'
import { Timeline } from './timeline'

const LAYOUTS: [LayoutName, IconName, string, string][] = [
  ['calendar', 'ring', 'By date', 'One lap of the ring is one year'],
  ['height', 'height', 'By height', 'Most commits in the middle'],
  ['burn', 'timer', 'By burn', 'Longest-lasting in the middle'],
]
const DRAWER_ROOM = 0.13

type Keep = 'all' | 'contest' | 'rest'
const KEEPS: [Keep, string][] = [
  ['all', 'All'],
  ['contest', 'Contests'],
  ['rest', 'The rest'],
]

export interface YardActions {
  light: (login: string) => void
  home: () => void
}

export class Yard {
  readonly root = el('div', { id: 'yard' })
  readonly timeline = new Timeline()
  private orbit: Orbit
  private drawer = new Drawer({ close: () => this.select(-1), step: (by) => this.step(by) })
  private selected = -1
  private layout: LayoutName = 'calendar'
  private keep: Keep = 'all'
  private read: NoteReader = async () => undefined
  private hands?: ReturnType<typeof handsBar>
  private active = false

  constructor(
    private stage: Stage,
    surface: HTMLElement,
    private actions: YardActions,
  ) {
    this.orbit = new Orbit(surface)
    this.timeline.onTouch = () => this.select(-1)
    addEventListener('keydown', (e) => this.key(e))
  }

  load(year: Year, read: NoteReader, own: boolean) {
    this.read = read
    this.selected = -1
    this.keep = 'all'
    this.layout = 'calendar'
    this.timeline.load(year)
    this.timeline.day = -1
    this.timeline.stop()
    this.hands = handsBar(this.stage)
    this.drawer.hide()
    this.draw(year, own)
  }

  private draw(year: Year, own: boolean) {
    const { sparks, medianDays, all } = this.stage.summary
    const groups = el('div', { cls: 'tabs', role: 'group', 'aria-label': 'Arrange the pots' }, LAYOUTS.map(([name, glyph, label, why]) => el('button', { type: 'button', 'data-layout': name, title: why, onclick: () => this.arrange(name) }, icon(glyph), el('span', {}, label))))
    const keeps = el('div', { cls: 'tabs text', role: 'group', 'aria-label': 'Choose which pots to show' }, KEEPS.map(([name, label]) => el('button', { type: 'button', 'data-keep': name, onclick: () => this.filter(name) }, label)))
    const finder = el('input', { list: 'pot-names', placeholder: 'Find a pot', 'aria-label': 'Find a pot' })
    finder.addEventListener('change', () => {
      const index = year.pots.findIndex((p) => p.name.toLowerCase() === finder.value.trim().toLowerCase())
      if (index >= 0) this.select(index)
      finder.value = ''
      finder.blur()
    })
    this.root.replaceChildren(
      el(
        'div',
        { cls: 'panel' },
        el('h1', {}, own ? 'The yard' : year.owner),
        el('p', {}, `${plural(all.length, 'pot')}, ${number(sparks)} sparks. Half were out within ${plural(medianDays, 'day')}.`),
        groups,
        keeps,
        this.hands!.bar,
        finder,
        el('datalist', { id: 'pot-names' }, year.pots.map((p) => el('option', { value: p.name }))),
        el('div', { cls: 'row tight' }, el('button', { cls: 'button small', type: 'button', title: 'Save this view as a picture', onclick: () => savePoster(this.stage) }, icon('camera'), 'Picture'), el('button', { cls: 'button small', type: 'button', title: 'Copy a link that holds this whole year', onclick: () => this.share(year, own) }, icon('link'), 'Copy link')),
        el('div', { cls: 'other' }, el('p', {}, own ? 'Light someone else’s 2026' : 'Light another'), askForm(this.actions.light, true), !own && el('small', {}, 'Up to 40 repos, and the latest 100 commits in each.'), !own && el('button', { cls: 'text-button', type: 'button', onclick: this.actions.home }, 'Back to my year')),
      ),
      this.drawer.root,
      this.timeline.root,
    )
    this.mark()
  }

  private mark() {
    const press = (key: 'layout' | 'keep', value: string) => this.root.querySelectorAll<HTMLElement>(`[data-${key}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[key] === value)))
    press('layout', this.layout)
    press('keep', this.keep)
  }

  private async share(year: Year, own: boolean) {
    const link = own ? `${location.origin}/yard` : `${location.origin}/yard#y=${toUrlText(pack(year))}`
    await navigator.clipboard.writeText(link).then(
      () => toast(own ? 'Link copied.' : `Link copied. The whole year is inside it, ${number(link.length)} characters.`),
      () => toast('Your browser blocked copying. Copy the address bar instead.'),
    )
    if (!own) history.replaceState(null, '', link)
  }

  arrange(name: LayoutName) {
    this.layout = name
    this.stage.arrange(name)
    this.mark()
    if (this.selected >= 0) this.visit(this.selected)
    else this.orbit.home()
  }

  filter(keep: Keep) {
    this.keep = keep
    const tests: Record<Keep, (i: number) => boolean> = { all: () => true, contest: (i) => this.stage.year.pots[i].contest, rest: (i) => !this.stage.year.pots[i].contest }
    this.stage.show(tests[keep])
    if (this.selected >= 0 && !tests[keep](this.selected)) this.select(-1)
    this.mark()
  }

  private visit(index: number) {
    this.orbit.visit(this.stage.spotOf(index), this.stage.heightOf(index))
  }

  select(index: number) {
    if (index === this.selected) return
    const { pots } = this.stage.year
    this.selected = index
    this.stage.pick = index
    if (index < 0) {
      this.drawer.hide()
      this.orbit.home()
      return
    }
    if (!this.stage.isShown(index)) this.filter('all')
    this.timeline.stop()
    this.visit(index)
    this.drawer.show(this.stage.summary.all[index], this.stage.year.owner, this.stage.year.year, this.read)
    this.root.dispatchEvent(new CustomEvent('pot', { detail: pots[index].name }))
  }

  private step(by: number) {
    const { length } = this.stage.year.pots
    let next = this.selected
    do next = (next + by + length) % length
    while (!this.stage.isShown(next) && next !== this.selected)
    this.select(next)
  }

  tap(x: number, y: number) {
    if (this.orbit.wasDragged) return
    const index = this.stage.potAt(x, y)
    if (index >= 0) this.select(index)
    else if (this.selected >= 0) this.select(-1)
  }

  private key(e: KeyboardEvent) {
    if (!this.active || (e.target as HTMLElement).matches('input')) return
    if (e.key === 'Escape') this.select(-1)
    if (e.key === 'ArrowRight') this.step(1)
    if (e.key === 'ArrowLeft') this.step(-1)
    if (e.key === ' ' && !(e.target as HTMLElement).matches('button, a')) {
      e.preventDefault()
      this.timeline.toggle()
    }
  }

  enter(pot = -1) {
    this.active = true
    this.orbit.home()
    this.stage.clock.uNight.value = 1
    if (pot >= 0) this.select(pot)
  }

  leave() {
    this.active = false
    this.select(-1)
    this.timeline.stop()
    this.filter('all')
    this.hands?.set(false)
  }

  get highlighted() {
    return this.selected
  }

  frame(dt: number) {
    if (!this.active) return
    this.timeline.tick(dt)
    const { clock } = this.stage
    const whole = this.timeline.day < 0
    clock.uAll.value = whole && this.selected < 0 ? 1 : 0
    clock.uFocus.value = this.selected
    clock.uDay.value = this.selected >= 0 ? -10 : this.timeline.day
    this.stage.look(this.orbit.view(dt, this.drawer.open && innerWidth > 900 ? DRAWER_ROOM : 0))
  }
}
