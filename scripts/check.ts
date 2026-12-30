import { chromium, type Page } from 'playwright-core'

const BASE = process.env.SITE ?? 'http://127.0.0.1:5199'
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome'
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const DESKTOP = { width: 1280, height: 760 }
const PHONE = { width: 390, height: 844 }

const expect = (ok: unknown, what: string) => {
  if (!ok) throw new Error(what)
}

const fakeRepo = (name: string) => ({ name, description: 'A hackathon entry', homepage: '', stargazers_count: 3 })
const fakeCommit = (day: number) => ({ sha: `${day}`.padStart(40, 'a'), commit: { message: `day ${day}`, author: { name: 'someone', date: `2026-03-${day}T10:00:00Z` } }, author: { login: 'someone' } })

async function pretendGitHub(page: Page) {
  await page.route('https://api.github.com/**', (route) => {
    const { pathname } = new URL(route.request().url())
    const cors = { 'access-control-allow-origin': '*' }
    if (pathname.endsWith('/nobody')) return route.fulfill({ status: 404, headers: cors, json: {} })
    if (pathname.startsWith('/users')) return route.fulfill({ headers: cors, json: { login: 'someone', name: 'Some One' } })
    if (pathname.startsWith('/search')) return route.fulfill({ headers: cors, json: { items: [fakeRepo('kite'), fakeRepo('lamp')] } })
    return route.fulfill({ headers: cors, json: [fakeCommit(12), fakeCommit(11), fakeCommit(10)] })
  })
}

const askFor = async (page: Page, login: string) => {
  await page.fill('#yard .ask input', login)
  await page.click('#yard .ask button')
}

const checks: [string, string, typeof DESKTOP, (page: Page) => Promise<void>][] = [
  ['every section fits the screen', '/', PHONE, async (page) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(wide <= 0, `the page is ${wide}px too wide`)
  }],
  ['the play button runs the year', '/', DESKTOP, async (page) => {
    await page.click('.dock button')
    await page.waitForFunction(() => scrollY > innerHeight, undefined, { timeout: 15_000 })
  }],
  ['the date follows the scroll', '/', DESKTOP, async (page) => {
    await page.evaluate(() => {
      const walk = document.querySelector<HTMLElement>('.beat-walk')!
      scrollTo(0, walk.offsetTop + walk.offsetHeight * 0.6)
    })
    await page.waitForFunction(() => document.querySelector('.date.on')?.textContent?.match(/Sep|Oct|Aug/), undefined, { timeout: 15_000 })
  }],
  ['pots can be found, stepped through and closed', '/yard', DESKTOP, async (page) => {
    await page.fill('[list="pot-names"]', 'tastemaker')
    await page.press('[list="pot-names"]', 'Enter')
    await page.waitForSelector('.commits a')
    expect((await page.textContent('.drawer h2')) === 'tastemaker', 'the wrong pot opened')
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('.drawer h2')?.textContent !== 'tastemaker')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.drawer', { state: 'hidden' })
  }],
  ['sorting, filtering and playback respond', '/yard', DESKTOP, async (page) => {
    await page.click('[data-layout="burn"]')
    await page.click('[data-keep="contest"]')
    expect((await page.getAttribute('[data-keep="contest"]', 'aria-pressed')) === 'true', 'the filter did not take')
    await page.click('.timeline button')
    await page.waitForFunction(() => document.querySelector('.day-label')?.textContent !== 'All year')
  }],
  ['the picture downloads', '/yard', DESKTOP, async (page) => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[title="Save this view as a picture"]')])
    expect(file.suggestedFilename().endsWith('2026.png'), 'no picture arrived')
  }],
  ['another year lights, shares and comes home', '/yard', DESKTOP, async (page) => {
    await pretendGitHub(page)
    await askFor(page, 'someone')
    await page.waitForFunction(() => document.querySelector('.panel h1')?.textContent === 'someone')
    await page.click('[title="Copy a link that holds this whole year"]')
    await page.waitForFunction(() => location.hash.startsWith('#y='))
    await page.reload()
    await page.waitForFunction(() => document.querySelector('.panel h1')?.textContent === 'someone')
    await page.click('.text-button')
    await page.waitForFunction(() => document.querySelector('.panel h1')?.textContent === 'The yard')
  }],
  ['an unknown name says so', '/yard', DESKTOP, async (page) => {
    await pretendGitHub(page)
    await askFor(page, 'nobody')
    await page.waitForSelector('.toast >> text=No public GitHub account')
  }],
  ['back and forward work', '/', DESKTOP, async (page) => {
    await page.click('[data-go="yard"]')
    expect(new URL(page.url()).pathname === '/yard', 'the address did not change')
    await page.goBack()
    await page.waitForFunction(() => document.body.dataset.mode !== 'yard')
  }],
]

const browser = await chromium.launch({ executablePath: CHROME, args: GL })
const run = async ([name, path, viewport, check]: (typeof checks)[number]) => {
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(15_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.goto(BASE + path)
    await page.waitForSelector('body.ready', { state: 'attached' })
    await check(page)
    expect(!errors.length, errors.join('; '))
    console.log(`pass  ${name}`)
    return true
  } catch (error) {
    console.log(`FAIL  ${name}: ${(error as Error).message.split('\n')[0]}`)
    return false
  } finally {
    await page.close()
  }
}

const results: boolean[] = []
const queue = [...checks]
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) results.push(await run(next))
}))
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
