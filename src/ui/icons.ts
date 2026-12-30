import back from '@phosphor-icons/core/assets/duotone/arrow-left-duotone.svg?raw'
import camera from '@phosphor-icons/core/assets/duotone/camera-duotone.svg?raw'
import close from '@phosphor-icons/core/assets/bold/x-bold.svg?raw'
import crowd from '@phosphor-icons/core/assets/duotone/users-three-duotone.svg?raw'
import fire from '@phosphor-icons/core/assets/duotone/fire-duotone.svg?raw'
import github from '@phosphor-icons/core/assets/fill/github-logo-fill.svg?raw'
import height from '@phosphor-icons/core/assets/duotone/arrow-line-up-duotone.svg?raw'
import link from '@phosphor-icons/core/assets/duotone/link-simple-duotone.svg?raw'
import lock from '@phosphor-icons/core/assets/duotone/lock-key-duotone.svg?raw'
import mute from '@phosphor-icons/core/assets/duotone/speaker-slash-duotone.svg?raw'
import next from '@phosphor-icons/core/assets/duotone/arrow-right-duotone.svg?raw'
import open from '@phosphor-icons/core/assets/duotone/arrow-square-out-duotone.svg?raw'
import pause from '@phosphor-icons/core/assets/fill/pause-fill.svg?raw'
import play from '@phosphor-icons/core/assets/fill/play-fill.svg?raw'
import ring from '@phosphor-icons/core/assets/duotone/calendar-blank-duotone.svg?raw'
import sound from '@phosphor-icons/core/assets/duotone/speaker-high-duotone.svg?raw'
import star from '@phosphor-icons/core/assets/duotone/star-duotone.svg?raw'
import timer from '@phosphor-icons/core/assets/duotone/hourglass-medium-duotone.svg?raw'
import trophy from '@phosphor-icons/core/assets/duotone/trophy-duotone.svg?raw'
import { el } from './dom'

const ICONS = { back, camera, close, crowd, fire, github, height, link, lock, mute, next, open, pause, play, ring, sound, star, timer, trophy }

export type IconName = keyof typeof ICONS

export function icon(name: IconName) {
  const holder = el('span', { cls: 'icon', 'aria-hidden': 'true' })
  holder.innerHTML = ICONS[name]
  return holder
}
