import type { NoteReader } from '../lib/archive'
import { clockLabel, dayLabel } from '../lib/calendar'
import { Hand } from '../lib/types'
import type { SparkHit, Stage } from '../scene/stage'
import { el, plural } from './dom'

const HAND_TEXT: Record<Hand, string> = { [Hand.Solo]: '', [Hand.WithClaude]: ' with Claude', [Hand.Stranger]: ' by someone else' }
const EDGE = 170

export class Readout {
  readonly root = el('div', { cls: 'readout', 'aria-hidden': 'true' })
  private name = el('b', {})
  private subject = el('span', {})
  private when = el('small', {})
  private key = ''
  read: NoteReader = async () => undefined

  constructor(private stage: Stage) {
    this.root.append(this.name, this.subject, this.when)
  }

  hide() {
    this.root.classList.remove('on')
    this.key = ''
  }

  private place(x: number, y: number) {
    const safeX = Math.min(innerWidth - EDGE, Math.max(EDGE, x))
    this.root.style.transform = `translate(${safeX}px, ${y}px) translate(-50%, ${y < 180 ? '24px' : 'calc(-100% - 18px)'})`
    this.root.classList.add('on')
  }

  async spark(hit: SparkHit) {
    this.place(hit.x, hit.y)
    const key = `${hit.pot}:${hit.order}`
    if (key === this.key) return
    this.key = key
    const { pots, year } = this.stage.year
    const pot = pots[hit.pot]
    const spark = pot.sparks[hit.order]
    this.name.textContent = pot.name
    this.when.textContent = `${dayLabel(spark.minute, year)}, ${clockLabel(spark.minute, year)}${HAND_TEXT[spark.hand]}`
    this.subject.textContent = '…'
    const note = await this.read(pot.name).catch(() => undefined)
    if (this.key === key) this.subject.textContent = note?.commits[hit.order]?.[1] ?? `Commit ${spark.mark}`
  }

  pot(index: number, x: number, y: number) {
    this.place(x, y)
    if (this.key === `pot:${index}`) return
    this.key = `pot:${index}`
    const { pot, days } = this.stage.summary.all[index]
    this.name.textContent = pot.name
    this.subject.textContent = `${plural(pot.sparks.length, 'spark')} over ${plural(days, 'day')}`
    this.when.textContent = 'Click to open'
  }
}
