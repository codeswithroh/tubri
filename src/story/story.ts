import Lenis from 'lenis'
import { BUNDLED_BYTES, RENT_SOL, TABLE } from '../lib/archive'
import { dayLabel, dayOf, MINUTES_PER_DAY } from '../lib/calendar'
import type { Unpacked } from '../lib/codec'
import { between, clamp, countWithin } from '../lib/math'
import { explorerLink } from '../lib/solana'
import type { Stage } from '../scene/stage'
import { askForm } from '../ui/ask'
import { el, number, plural, words } from '../ui/dom'
import { handsBar } from '../ui/hands'
import { icon, type IconName } from '../ui/icons'
import { direct, Pace, type Beat, type BeatName } from './journey'
import { MOMENTS } from './moments'
import { slotGrid } from './slots'

const CONTEST_SOURCE = 'https://ruralindiaonline.org/article/the-tubri-competition'
const SHOW_SECONDS = 75
const OPENING_SECONDS = 4.5
const FADE_SECONDS = 2.6

export interface StoryActions {
  enterYard: (pot?: number) => void
  light: (login: string) => void
}

export type SourceState = { from: 'solana'; ms: number; frozen: boolean } | { from: 'copy'; why: string } | { from: 'waiting' }

const sourceText = (state: SourceState) => {
  if (state.from === 'waiting') return 'Reading the year from Solana…'
  if (state.from === 'copy') return `${state.why} You are watching the copy that ships with this page.`
  return `What you just watched was read from Solana in ${Math.round(state.ms)} ms.${state.frozen ? ' The table is frozen.' : ''}`
}

export class Story {
  readonly root: HTMLElement
  private lenis = new Lenis({ autoRaf: false, lerp: 0.085 })
  private pace: Pace
  private beats: { name: BeatName; node: HTMLElement }[] = []
  private minutes: number[]
  private date = el('span', { cls: 'date-day' })
  private count = el('span', { cls: 'date-count' })
  private dateBox = el('div', { cls: 'date', 'aria-hidden': 'true' }, this.date, this.count)
  private cards: { node: HTMLElement; day: number }[] = []
  private source = el('p', { cls: 'source-line', role: 'status' })
  private hands: ReturnType<typeof handsBar>
  private playButton: HTMLButtonElement
  private star: number
  private playing = false
  private age = 0
  private active = false

  constructor(
    private stage: Stage,
    unpacked: Unpacked,
    private actions: StoryActions,
  ) {
    this.pace = new Pace(stage.year)
    this.star = stage.summary.longest.index
    this.hands = handsBar(stage)
    this.minutes = stage.year.pots.flatMap((p) => p.sparks.map((s) => s.minute / MINUTES_PER_DAY)).sort((a, b) => a - b)
    this.playButton = el('button', { cls: 'button hot show', type: 'button', onclick: () => this.toggleShow(), title: 'Plays the whole year in 75 seconds. Scroll any time to take over.' })
    this.drawPlay()
    this.root = el('main', { id: 'story' }, this.hero(), this.craft(), this.walk(), this.verdict(), this.chain(unpacked), this.yours())
    addEventListener('wheel', this.stopShow, { passive: true })
    addEventListener('touchstart', this.stopShow, { passive: true })
  }

  private section(name: BeatName, ...children: HTMLElement[]) {
    const node = el('section', { cls: `beat beat-${name}` }, el('div', { cls: 'pin' }, children))
    this.beats.push({ name, node })
    return node
  }

  private hero() {
    const { all, sparks, medianDays } = this.stage.summary
    return this.section(
      'hero',
      el(
        'div',
        { cls: 'hero-copy' },
        el('h1', {}, el('span', { cls: 'line' }, words(`I lit ${all.length} fireworks this year.`)), el('em', { cls: 'line' }, words(`Most were out in ${medianDays} days.`))),
        el('p', { cls: 'lead' }, `Every project I started in 2026 is a clay pot. Each of the ${number(sparks)} commits is one spark.`),
        el('div', { cls: 'row' }, el('button', { cls: 'button', type: 'button', onclick: () => this.actions.enterYard() }, 'Look around the yard')),
      ),
    )
  }

  private craft() {
    const { contest, all } = this.stage.summary
    const rule = (name: IconName, title: string, text: string) => el('li', {}, icon(name), el('div', {}, el('b', {}, title), el('span', {}, text)))
    return this.section(
      'craft',
      el(
        'div',
        { cls: 'side' },
        el('p', { cls: 'bangla', lang: 'bn' }, 'তুবড়ি'),
        el('h2', {}, 'In Bengal, this is a tubri.'),
        el('p', {}, 'A clay pot, packed with powder and lit from the top. ', el('a', { href: CONTEST_SOURCE, target: '_blank', rel: 'noreferrer' }, 'Makardah village'), ' has held a contest for them, scored by judges on a rooftop.'),
        el('ul', { cls: 'rules' }, rule('height', 'How high it goes', 'commits in the project'), rule('star', 'How bright it burns', 'stars on GitHub'), rule('timer', 'How long it lasts', 'days I came back to it')),
        el('p', { cls: 'aside' }, `${contest} of my ${all.length} were built for a contest too, so the scoring seemed fair.`),
      ),
    )
  }

  private walk() {
    const { pots } = this.stage.year
    const cards = MOMENTS.flatMap((m) => {
      const index = pots.findIndex((p) => p.name === m.pot)
      if (index < 0) return []
      const node = el('button', { cls: 'moment', type: 'button', title: `Open ${m.pot} in the yard`, onclick: () => this.actions.enterYard(index) }, el('h3', {}, m.title), el('p', {}, m.text))
      this.cards.push({ node, day: m.day })
      return [node]
    })
    return this.section('walk', this.dateBox, el('div', { cls: 'moments' }, cards), el('p', { cls: 'hint' }, 'Stop, and the sparks hang in the air. Point at one to read its commit.'))
  }

  private verdict() {
    const { tallest, longest, brightest, all } = this.stage.summary
    const others = all.reduce((sum, s) => sum + s.pot.stars, 0) - brightest.pot.stars
    const prize = (name: IconName, title: string, index: number, score: string) =>
      el('button', { cls: 'prize', type: 'button', title: 'Open it in the yard', onclick: () => this.actions.enterYard(index) }, icon(name), el('span', { cls: 'prize-title' }, title), el('b', {}, all[index].pot.name), el('span', {}, score))
    return this.section(
      'verdict',
      el('div', { cls: 'verdict-head' }, el('h2', {}, 'One pot took two of the three prizes.'), el('p', {}, `The other ${all.length - 1} have ${plural(others, 'star')} between them.`)),
      el(
        'div',
        { cls: 'verdict-foot' },
        el(
          'div',
          { cls: 'prizes' },
          prize('height', 'Highest', tallest.index, plural(tallest.pot.sparks.length, 'spark')),
          prize('star', 'Brightest', brightest.index, plural(brightest.pot.stars, 'star')),
          prize('timer', 'Longest', longest.index, plural(longest.days, 'day')),
        ),
        this.hands.bar,
      ),
    )
  }

  private chain(unpacked: Unpacked) {
    const { all, sparks } = this.stage.summary
    const cost = RENT_SOL ? ` Storing it took ${RENT_SOL.toFixed(4)} test SOL.` : ''
    return this.section(
      'chain',
      el(
        'div',
        { cls: 'sheet' },
        el(
          'div',
          { cls: 'sheet-copy' },
          el('h2', {}, 'The pots burn out. The record shouldn’t.'),
          el('p', {}, `All ${all.length} pots and ${number(sparks)} sparks fit in ${number(BUNDLED_BYTES.length)} bytes. I wrote them into a Solana lookup table, then gave up the key. Nobody can edit my year now, and that includes me.`),
          this.source,
          el('p', { cls: 'small' }, `This is Solana’s test network, which can be reset one day.${cost}`),
          TABLE && el('a', { cls: 'button dark', href: explorerLink(TABLE), target: '_blank', rel: 'noreferrer' }, icon('lock'), 'See it on the explorer'),
        ),
        slotGrid(unpacked, (pot) => this.actions.enterYard(pot)),
      ),
    )
  }

  private yours() {
    return this.section(
      'yours',
      el('div', { cls: 'yours-copy' }, el('h2', {}, 'How long did yours burn?'), el('p', {}, 'Type a GitHub name and its public 2026 goes up in the same yard. No login, and nothing is stored.'), askForm(this.actions.light)),
    )
  }

  get dock() {
    return this.playButton
  }

  setSource(state: SourceState) {
    this.source.dataset.from = state.from
    this.source.textContent = sourceText(state)
  }

  private stopShow = () => {
    if (!this.playing) return
    this.playing = false
    this.lenis.stop()
    this.lenis.start()
    this.drawPlay()
  }

  private drawPlay() {
    this.playButton.replaceChildren(icon(this.playing ? 'pause' : 'play'), el('span', {}, this.playing ? 'Hold it there' : 'Light the year'))
  }

  toggleShow() {
    if (this.playing) return this.stopShow()
    const walk = this.beats.find((b) => b.name === 'walk')!.node
    const top = walk.offsetTop
    const bottom = top + walk.offsetHeight
    this.playing = true
    this.drawPlay()
    const run = (from: number) =>
      this.lenis.scrollTo(bottom, { duration: SHOW_SECONDS * clamp((bottom - from) / walk.offsetHeight, 0.05), easing: (t) => t, onComplete: this.stopShow })
    if (scrollY >= top && scrollY < bottom - 10) return run(scrollY)
    this.lenis.scrollTo(top, { duration: 3.2, onComplete: () => this.playing && run(top) })
  }

  enter() {
    this.active = true
    this.lenis.start()
    this.lenis.resize()
    this.stage.arrange('calendar')
    this.stage.show(() => true)
  }

  leave() {
    this.stopShow()
    this.active = false
    this.lenis.stop()
    this.hands.set(false)
    this.stage.clock.uPour.value = 1
  }

  private current(): Beat {
    const at = this.beats.findLast((b) => b.node.offsetTop <= scrollY + 1) ?? this.beats[0]
    if (at === this.beats[this.beats.length - 1]) return { name: at.name, progress: 1 }
    return { name: at.name, progress: clamp((scrollY - at.node.offsetTop) / at.node.offsetHeight) }
  }

  frame(dt: number) {
    if (!this.active) return
    this.lenis.raf(performance.now())
    this.age += dt
    const beat = this.current()
    const { clock } = this.stage
    direct(this.stage, beat, this.pace, this.star)
    this.root.dataset.beat = beat.name
    const onStar = beat.name === 'hero' || (beat.name === 'craft' && beat.progress < 0.85)
    clock.uFocus.value = onStar ? this.star : -1
    const opening = beat.name === 'hero' && this.age < OPENING_SECONDS + FADE_SECONDS
    if (opening) clock.uAll.value = 1
    clock.uPour.value = opening ? 1 - between(this.age, OPENING_SECONDS - 1, OPENING_SECONDS + FADE_SECONDS) : 1
    this.drawWalk(beat)
  }

  private drawWalk(beat: Beat) {
    const day = this.stage.clock.uDay.value
    const visible = beat.name === 'walk' && beat.progress > 0.004 && beat.progress < 0.975
    this.dateBox.classList.toggle('on', visible)
    if (visible) {
      this.date.textContent = dayLabel(dayOf(day * MINUTES_PER_DAY) * MINUTES_PER_DAY, this.stage.year.year)
      this.count.textContent = plural(countWithin(this.minutes, 0, day), 'spark')
    }
    for (const { node, day: at } of this.cards) node.classList.toggle('on', visible && day > at + 0.05 && day < at + 2.6)
  }
}
