import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { looksLikeContest, shapePot, type RawCommit } from '../src/lib/history'
import { pack } from '../src/lib/codec'
import type { Year, YearNotes } from '../src/lib/types'

const run = promisify(execFile)
const OWNER = process.argv[2] ?? 'codeswithroh'
const YEAR = Number(process.argv[3] ?? 2026)
const OFFSET = 330
const CACHE = '.cache/repos'
const AT_ONCE = 8
const OWNER_NAMES = new Set([OWNER, 'Rohit Purkait', 'Rohit'].map((n) => n.toLowerCase()))
const contests = JSON.parse(readFileSync('src/data/contests.json', 'utf8'))

const git = async (...args: string[]) => (await run('git', args, { maxBuffer: 1 << 28 })).stdout

interface Listed {
  name: string
  description: string | null
  homepage: string | null
  stargazers_count: number
  created_at: string
  private: boolean
}

async function listRepos(): Promise<Listed[]> {
  const q = encodeURIComponent(`user:${OWNER} created:${YEAR}-01-01..${YEAR}-12-31 fork:false is:public`)
  const reply = await fetch(`https://api.github.com/search/repositories?q=${q}&per_page=100`)
  if (!reply.ok) throw new Error(`GitHub answered ${reply.status}`)
  const { items, total_count } = await reply.json()
  if (items.length < total_count) throw new Error(`Only got ${items.length} of ${total_count} repos`)
  return items
}

async function fetchHistory(name: string) {
  const dir = `${CACHE}/${name}.git`
  if (existsSync(dir)) await git('-C', dir, 'fetch', '-q', 'origin', '+HEAD:refs/heads/latest')
  else {
    await git('clone', '-q', '--bare', '--filter=tree:0', `https://github.com/${OWNER}/${name}.git`, dir)
    await git('-C', dir, 'fetch', '-q', 'origin', '+HEAD:refs/heads/latest')
  }
  return dir
}

async function readCommits(dir: string): Promise<RawCommit[]> {
  const log = await git('-C', dir, 'log', 'latest', '--format=%H%x1f%aI%x1f%an%x1f%s%x1f%b%x1e')
  return log
    .split('\x1e')
    .map((row) => row.trim())
    .filter(Boolean)
    .map((row) => {
      const [sha, date, author, subject, body] = row.split('\x1f')
      return { sha, date, author, subject, body }
    })
}

async function readReadme(dir: string) {
  const names = (await git('-C', dir, 'ls-tree', '--name-only', 'latest')).split('\n')
  const file = names.find((n) => /^readme/i.test(n))
  return file ? git('-C', dir, 'show', `latest:${file}`) : ''
}

function isContest(name: string, text: string) {
  if (name in contests.added) return true
  if (name in contests.removed) return false
  return looksLikeContest(text)
}

async function gatherOne(repo: Listed) {
  const about = repo.description ?? ''
  const dir = await fetchHistory(repo.name)
  const [commits, readme] = await Promise.all([readCommits(dir), readReadme(dir)])
  return shapePot(
    {
      name: repo.name,
      about,
      site: repo.homepage ?? '',
      stars: repo.stargazers_count,
      contest: isContest(repo.name, [repo.name, about, readme].join('\n')),
      commits,
    },
    { year: YEAR, offsetMinutes: OFFSET, isOwner: (a) => OWNER_NAMES.has(a.toLowerCase()) },
  )
}

async function inBatches<T, R>(items: T[], work: (item: T) => Promise<R>) {
  const done: R[] = []
  for (let i = 0; i < items.length; i += AT_ONCE) done.push(...(await Promise.all(items.slice(i, i + AT_ONCE).map(work))))
  return done
}

mkdirSync(CACHE, { recursive: true })
const gathered = (await inBatches(await listRepos(), gatherOne))
  .filter(({ pot }) => pot.sparks.length > 0)
  .sort((a, b) => a.pot.sparks[0].minute - b.pot.sparks[0].minute)

const year: Year = { owner: OWNER, year: YEAR, offsetMinutes: OFFSET, pots: gathered.map((g) => g.pot) }
const notes: YearNotes = Object.fromEntries(gathered.map((g) => [g.pot.name, g.note]))
const packed = pack(year)

writeFileSync('src/data/year.json', JSON.stringify({ packed: Buffer.from(packed).toString('base64') }))
writeFileSync('public/notes.json', JSON.stringify(notes))
console.log({
  pots: year.pots.length,
  sparks: year.pots.reduce((sum, p) => sum + p.sparks.length, 0),
  contest: year.pots.filter((p) => p.contest).length,
  bytes: packed.length,
  room: 8192 - packed.length,
})
