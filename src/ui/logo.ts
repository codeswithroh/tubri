import { el } from './dom'
import mark from '../../public/mark.svg?raw'

export function logo() {
  const holder = el('span', { cls: 'logo-mark', 'aria-hidden': 'true' })
  holder.innerHTML = mark
  return el('span', { cls: 'logo' }, holder, el('span', { cls: 'logo-word' }, 'Tubri'))
}
