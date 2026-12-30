import type { Unpacked } from '../lib/codec'
import { SLOT_BYTES } from '../lib/table'
import { el, plural } from '../ui/dom'

export function slotGrid({ year, ranges, size }: Unpacked, onPick: (pot: number) => void) {
  const caption = el('p', { cls: 'slots-caption' }, 'Each square is 32 bytes. Pick one to see what it holds.')
  const potsIn = (slot: number) => {
    const from = slot * SLOT_BYTES
    return ranges.flatMap((r, i) => (r.start < from + SLOT_BYTES && r.end > from ? [i] : []))
  }
  const contents = Array.from({ length: Math.ceil(size / SLOT_BYTES) }, (_, slot) => potsIn(slot))
  const cells = contents.map((held, slot) => {
    const lastHeld = held[held.length - 1]
    const cell = el('button', {
      cls: 'slot',
      type: 'button',
      'data-tone': lastHeld % 2,
      'aria-label': `Bytes ${slot * SLOT_BYTES} to ${(slot + 1) * SLOT_BYTES}: ${held.map((i) => year.pots[i].name).join(', ')}`,
      style: `--o:${slot}`,
      onclick: () => onPick(lastHeld),
    })
    const describe = () => {
      cells.forEach((c, i) => c.classList.toggle('kin', contents[i].some((p) => held.includes(p))))
      const sparks = held.reduce((sum, i) => sum + year.pots[i].sparks.length, 0)
      caption.textContent = `${held.map((i) => year.pots[i].name).join(', ')}: ${plural(sparks, 'spark')}`
    }
    cell.addEventListener('pointerenter', describe)
    cell.addEventListener('focus', describe)
    return cell
  })
  return el('div', { cls: 'slots' }, el('div', { cls: 'slots-grid' }, cells), caption)
}
