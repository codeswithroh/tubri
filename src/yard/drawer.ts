import type { NoteReader } from '../lib/archive'
import { clockLabel, dayLabel, dayOf } from '../lib/calendar'
import { Hand } from '../lib/types'
import type { PotStats } from '../lib/year'
import { el, plural, safeLink } from '../ui/dom'
import { icon } from '../ui/icons'

const SKELETON_ROWS = 6
const FIRST_ROWS = 60

export interface DrawerActions {
  close: () => void
  step: (by: number) => void
}

export class Drawer {
  readonly root = el('aside', { cls: 'drawer', 'aria-label': 'Project', hidden: true })
  private shown = -1

  constructor(private actions: DrawerActions) {}

  get open() {
    return !this.root.hidden
  }

  hide() {
    this.root.hidden = true
    this.shown = -1
  }

  async show(stats: PotStats, owner: string, year: number, read: NoteReader) {
    const { pot, index, days } = stats
    this.shown = index
    this.root.hidden = false
    this.root.scrollTop = 0
    const repo = `https://github.com/${owner}/${pot.name}`
    const about = el('p', { cls: 'about skeleton' }, '\u00a0')
    const links = el('div', { cls: 'row' }, el('a', { cls: 'button small', href: repo, target: '_blank', rel: 'noreferrer' }, icon('github'), 'Code'))
    const list = el('ol', { cls: 'commits' }, Array.from({ length: Math.min(SKELETON_ROWS, pot.sparks.length) }, () => el('li', { cls: 'skeleton' }, '\u00a0')))
    const round = (name: 'back' | 'next' | 'close', label: string, act: () => void) => el('button', { cls: 'round', type: 'button', title: label, 'aria-label': label, onclick: act }, icon(name))
    this.root.replaceChildren(
      el('header', {}, round('back', 'Previous pot (left arrow)', () => this.actions.step(-1)), round('next', 'Next pot (right arrow)', () => this.actions.step(1)), el('span', { cls: 'grow' }), round('close', 'Close (escape)', this.actions.close)),
      el('h2', {}, pot.name),
      about,
      el('dl', { cls: 'scores' }, this.score('height', plural(pot.sparks.length, 'spark')), this.score('star', plural(pot.stars, 'star')), this.score('timer', plural(days, 'day')), pot.contest && this.score('trophy', 'for a contest')),
      this.calendar(stats, year),
      links,
      list,
    )
    const note = await read(pot.name).catch(() => undefined)
    if (this.shown !== index) return
    about.classList.remove('skeleton')
    about.textContent = note?.about || 'No description.'
    if (note?.site) links.prepend(el('a', { cls: 'button small hot', href: safeLink(note.site), target: '_blank', rel: 'noreferrer' }, icon('open'), 'Open the site'))
    const rows = pot.sparks.map((spark, i) => {
      const [sha, subject] = note?.commits[i] ?? [spark.mark, `Commit ${spark.mark}`]
      return el(
        'li',
        { 'data-hand': spark.hand },
        el('a', { href: note ? `${repo}/commit/${sha}` : repo, target: '_blank', rel: 'noreferrer' }, el('span', {}, subject), el('time', {}, `${dayLabel(spark.minute, year)}, ${clockLabel(spark.minute, year)}${spark.hand === Hand.WithClaude ? ', with Claude' : ''}`)),
      )
    })
    list.replaceChildren(...rows.slice(0, FIRST_ROWS))
    if (rows.length <= FIRST_ROWS) return
    const more = el('button', { cls: 'button small', type: 'button' }, `Show the other ${rows.length - FIRST_ROWS}`)
    more.addEventListener('click', () => {
      list.append(...rows.slice(FIRST_ROWS))
      more.remove()
    })
    this.root.append(more)
  }

  private score(name: 'height' | 'star' | 'timer' | 'trophy', text: string) {
    return el('div', {}, icon(name), el('dd', {}, text))
  }

  private calendar({ pot, first, last }: PotStats, year: number) {
    const start = Math.floor(first)
    const length = Math.max(14, Math.floor(last) - start + 1)
    const counts = new Array<number>(length).fill(0)
    pot.sparks.forEach((s) => counts[dayOf(s.minute) - start]++)
    const peak = Math.max(...counts)
    const label = (day: number) => dayLabel(day * 1440, year)
    return el(
      'figure',
      { cls: 'burn' },
      el('div', { cls: 'burn-bars' }, counts.map((c, i) => el('i', { style: `--h:${c / peak}`, title: c ? `${label(start + i)}: ${plural(c, 'spark')}` : undefined }))),
      el('figcaption', {}, el('span', {}, label(start)), el('span', {}, Math.floor(last) === start ? 'one day' : `last spark ${label(Math.floor(last))}`)),
    )
  }
}
