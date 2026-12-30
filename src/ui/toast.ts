import { el } from './dom'

const SHOW_MS = 4200
const holder = el('div', { cls: 'toasts', role: 'status', 'aria-live': 'polite' })

export function toast(text: string) {
  if (!holder.isConnected) document.body.append(holder)
  const node = el('p', { cls: 'toast' }, text)
  holder.replaceChildren(node)
  setTimeout(() => node.remove(), SHOW_MS)
}
