import type { Stage } from '../scene/stage'
import { HEX } from '../scene/palette'
import { el, number, plural } from './dom'
import { toast } from './toast'

const WIDTH = 1600
const HEIGHT = 1000

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image()
    image.onload = () => done(image)
    image.onerror = fail
    image.src = src
  })

export async function savePoster(stage: Stage) {
  const scene = await loadImage(stage.picture())
  const canvas = el('canvas', { width: WIDTH, height: HEIGHT })
  const ink = canvas.getContext('2d')!
  ink.fillStyle = HEX.cobalt
  ink.fillRect(0, 0, WIDTH, HEIGHT)
  const scale = Math.max(WIDTH / scene.width, HEIGHT / scene.height)
  ink.drawImage(scene, (WIDTH - scene.width * scale) / 2, (HEIGHT - scene.height * scale) / 2, scene.width * scale, scene.height * scale)
  const { summary, year } = stage
  ink.fillStyle = HEX.cream
  ink.textBaseline = 'alphabetic'
  ink.font = '600 58px "Anek Bangla Variable", sans-serif'
  ink.fillText(`${year.owner}, ${year.year}`, 64, 116)
  ink.font = '400 28px "Anek Bangla Variable", sans-serif'
  ink.fillText(`${plural(summary.all.length, 'pot')}. ${number(summary.sparks)} sparks. Half were out within ${plural(summary.medianDays, 'day')}.`, 64, 162)
  const link = el('a', { href: canvas.toDataURL('image/png'), download: `tubri-${year.owner}-${year.year}.png` })
  link.click()
  toast('Picture saved.')
}
