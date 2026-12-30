import { Hand } from '../lib/types'
import type { Stage } from '../scene/stage'
import { el, number } from './dom'

const LABELS: [Hand, string][] = [
  [Hand.Solo, 'just me'],
  [Hand.WithClaude, 'me and Claude'],
  [Hand.Stranger, 'other people'],
]
const LEAST_SHARE = 14

export function handsBar(stage: Stage) {
  const { tally } = stage.summary
  const bar = el(
    'button',
    { cls: 'hands', type: 'button', 'aria-pressed': 'false', title: 'Colour the sparks by who made them' },
    el('span', { cls: 'hands-bar' }, LABELS.map(([hand]) => el('i', { 'data-hand': hand, style: `flex:${Math.max(tally[hand], LEAST_SHARE)}` }))),
    el('span', { cls: 'hands-key' }, LABELS.map(([hand, label]) => el('span', { 'data-hand': hand }, el('b', {}, number(tally[hand])), ` ${label}`))),
  )
  const set = (on: boolean) => {
    bar.setAttribute('aria-pressed', String(on))
    stage.byHand = on
  }
  bar.addEventListener('click', () => set(bar.getAttribute('aria-pressed') !== 'true'))
  return { bar, set }
}
