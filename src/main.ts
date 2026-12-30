import '@fontsource-variable/anek-bangla/index.css'
import '@fontsource/tiro-bangla/400.css'
import '@fontsource/tiro-bangla/400-italic.css'
import './styles/main.css'
import { bundledYear, chainYear, ownNoteReader, ownNotes, readerFrom, TABLE, type NoteReader } from './lib/archive'
import { fromBase64, unpack } from './lib/codec'
import { lightUp } from './lib/github'
import type { Year } from './lib/types'
import { Stage } from './scene/stage'
import { Story, type SourceState } from './story/story'
import { el } from './ui/dom'
import { icon } from './ui/icons'
import { Labels } from './ui/labels'
import { logo } from './ui/logo'
import { Readout } from './ui/readout'
import { Crackle } from './ui/sound'
import { toast } from './ui/toast'
import { Yard } from './yard/yard'

const REPO = 'https://github.com/codeswithroh/tubri'
const CHAIN_PATIENCE_MS = 2500

type Mode = 'story' | 'yard'

const canvas = document.querySelector<HTMLCanvasElement>('#sky')!
const app = document.querySelector<HTMLElement>('#app')!
const touch = el('div', { id: 'touch' })
const crackle = new Crackle()

async function openArchive() {
  const own = bundledYear()
  if (!TABLE) return { unpacked: own, source: { from: 'copy', why: 'The year goes to Solana when it is over.' } as SourceState }
  const late = new Promise<never>((_, fail) => setTimeout(() => fail(new Error('Solana took too long.')), CHAIN_PATIENCE_MS))
  return Promise.race([chainYear(), late]).then(
    (chain) => ({ unpacked: chain, source: { from: 'solana', ms: chain.tookMs, frozen: chain.frozen } as SourceState }),
    () => ({ unpacked: own, source: { from: 'copy', why: 'Solana did not answer in time.' } as SourceState }),
  )
}

function startApp(unpacked: ReturnType<typeof bundledYear>, source: SourceState) {
  const own = unpacked.year
  const stage = new Stage(canvas)
  stage.load(own)
  const story = new Story(stage, unpacked, { enterYard: (pot) => go('yard', pot), light })
  story.setSource(source)
  const yard = new Yard(stage, touch, { light, home: () => (load(own, ownNoteReader, true), history.replaceState(null, '', '/yard'), yard.enter()) })
  const labels = new Labels(stage)
  const readout = new Readout(stage)
  const pointer = { x: -1, y: -1, live: false }
  let mode: Mode = 'story'
  let ownLoaded = true
  let storyScroll = 0

  function load(year: Year, read: NoteReader, isOwn: boolean) {
    if (stage.year !== year) stage.load(year)
    ownLoaded = isOwn
    readout.read = read
    readout.hide()
    yard.load(year, read, isOwn)
  }

  function go(next: Mode, pot?: number, push = true) {
    if (next === mode && pot === undefined) return
    if (push && next !== mode) history.pushState({ mode: next }, '', next === 'yard' ? '/yard' : '/')
    if (mode === 'story' && next === 'yard') storyScroll = scrollY
    if (next === 'story' && !ownLoaded) load(own, ownNoteReader, true)
    mode = next
    document.body.dataset.mode = next
    nav.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === next)))
    if (next === 'yard') {
      story.leave()
      yard.enter(pot)
    } else {
      yard.leave()
      scrollTo(0, storyScroll)
      story.enter()
    }
  }

  const progress = el('div', { cls: 'progress', role: 'status', hidden: true })
  async function light(login: string) {
    if (!login) return
    go('yard')
    document.body.classList.add('busy')
    progress.hidden = false
    progress.replaceChildren(el('b', {}, `Packing ${login}’s pots`), el('span', {}, 'Asking GitHub…'), el('i', { style: '--p:0.04' }))
    const [, line, bar] = [...progress.children] as HTMLElement[]
    try {
      const found = await lightUp(login, own.year, ({ done, total, name }) => {
        line.textContent = `${done} of ${total}: ${name}`
        bar.style.setProperty('--p', String(done / total))
      })
      load(found.year, readerFrom(found.notes), false)
      yard.enter()
    } catch (error) {
      toast((error as Error).message)
    } finally {
      progress.hidden = true
      document.body.classList.remove('busy')
    }
  }

  const soundButton = el('button', { cls: 'round', type: 'button', title: 'Turn the crackle on', 'aria-label': 'Sound', 'aria-pressed': 'false' }, icon('mute'))
  soundButton.addEventListener('click', async () => {
    const on = await crackle.toggle()
    soundButton.setAttribute('aria-pressed', String(on))
    soundButton.title = on ? 'Turn the crackle off' : 'Turn the crackle on'
    soundButton.replaceChildren(icon(on ? 'sound' : 'mute'))
  })
  const goTo = (to: Mode, text: string) => el('button', { type: 'button', cls: 'nav-link', 'data-go': to, 'aria-current': String(to === mode), onclick: () => go(to) }, text)
  const nav = el(
    'nav',
    { cls: 'nav' },
    el('button', { cls: 'home', type: 'button', 'aria-label': 'Tubri, back to the start', onclick: () => (mode === 'yard' ? go('story') : scrollTo({ top: 0, behavior: 'smooth' })) }, logo()),
    el('span', { cls: 'nav-links' }, goTo('story', 'The year'), goTo('yard', 'The yard')),
    el('span', { cls: 'nav-tools' }, soundButton, el('a', { cls: 'round', href: REPO, target: '_blank', rel: 'noreferrer', title: 'Read the code', 'aria-label': 'Read the code on GitHub' }, icon('github'))),
  )

  app.append(touch, labels.root, story.root, yard.root, el('div', { cls: 'dock' }, story.dock), nav, progress, readout.root)
  load(own, ownNoteReader, true)

  addEventListener('pointermove', (e) => {
    pointer.x = e.clientX
    pointer.y = e.clientY
    pointer.live = !(e.target as HTMLElement).closest?.('button, a, input, .drawer, .panel, .sheet, .timeline')
  })
  document.addEventListener('pointerleave', () => (pointer.live = false))
  touch.addEventListener('click', (e) => yard.tap(e.clientX, e.clientY))
  addEventListener('popstate', () => go(location.pathname === '/yard' ? 'yard' : 'story', undefined, false))

  function point() {
    const readable = pointer.live && (mode === 'yard' || ['walk', 'verdict'].includes(story.root.dataset.beat ?? ''))
    if (!readable) return readout.hide()
    const pot = mode === 'yard' ? stage.potAt(pointer.x, pointer.y) : -1
    touch.style.cursor = pot >= 0 ? 'pointer' : 'grab'
    if (pot >= 0) return readout.pot(pot, pointer.x, pointer.y)
    const hit = stage.sparkAt(pointer.x, pointer.y)
    if (hit) readout.spark(hit)
    else readout.hide()
  }

  stage.onFrame = (dt) => {
    story.frame(dt)
    yard.frame(dt)
    crackle.tick(stage.heats.reduce((a, b) => a + b, 0), dt)
    labels.frame(mode === 'yard' ? yard.highlighted >= 0 || yard.timeline.day >= 0 : story.root.dataset.beat === 'walk', yard.highlighted)
    point()
  }

  const shared = location.hash.match(/^#y=(.+)$/)?.[1]
  if (shared) {
    try {
      load(unpack(fromBase64(shared)).year, async () => undefined, false)
    } catch {
      toast('That link is damaged, so here is my year instead.')
    }
  }
  if (location.pathname.startsWith('/yard') || shared) go('yard', undefined, false)
  else story.enter()
  stage.start()
  ownNotes().catch(() => undefined)
  requestAnimationFrame(() => document.body.classList.add('ready'))
  if (import.meta.env.DEV) Object.assign(window, { stage, story, yard })
}

const opened = await openArchive()
await document.fonts.ready
startApp(opened.unpacked, opened.source)
