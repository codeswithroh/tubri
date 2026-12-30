import type { Stage } from '../scene/stage'
import { el } from './dom'

const MOST = 6

export class Labels {
  readonly root = el('div', { cls: 'labels', 'aria-hidden': 'true' })
  private pool = Array.from({ length: MOST }, () => el('span', {}))

  constructor(private stage: Stage) {
    this.root.append(...this.pool)
  }

  frame(shown: boolean, always: number) {
    const labels = shown ? this.stage.labels(MOST, always) : []
    this.pool.forEach((node, i) => {
      const label = labels[i]
      node.classList.toggle('on', Boolean(label))
      if (!label) return
      node.textContent = this.stage.year.pots[label.pot].name
      node.style.transform = `translate(${label.x.toFixed(1)}px, ${label.y.toFixed(1)}px) translate(-50%, 0)`
    })
  }
}
