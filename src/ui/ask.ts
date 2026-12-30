import { el } from './dom'
import { icon } from './icons'

export function askForm(onLight: (login: string) => void, compact = false) {
  const input = el('input', { name: 'login', placeholder: 'GitHub username', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', required: true, 'aria-label': 'GitHub username' })
  const form = el('form', { cls: `ask ${compact ? 'compact' : ''}` }, input, el('button', { cls: 'button hot', type: 'submit', title: 'Light this account’s public 2026' }, icon('fire'), 'Light it'))
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    onLight(input.value.trim().replace(/^@/, ''))
  })
  return form
}
