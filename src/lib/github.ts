import { shapePot, looksLikeContest, type RawCommit } from './history'
import type { Year, YearNotes } from './types'

const API = 'https://api.github.com'
const MOST_REPOS = 40
const AT_ONCE = 6

export interface Progress {
  done: number
  total: number
  name: string
}

async function ask<T>(path: string): Promise<T> {
  const reply = await fetch(API + path, { headers: { accept: 'application/vnd.github+json' } })
  if (reply.ok) return reply.json()
  const spent = reply.headers.get('x-ratelimit-remaining') === '0'
  if (reply.status === 409) return [] as T
  if (spent || reply.status === 429) {
    const reset = Number(reply.headers.get('x-ratelimit-reset')) * 1000
    const wait = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 60_000)) : 60
    throw new Error(`GitHub allows 60 free lookups an hour and this connection has used them. Try again in ${wait} min.`)
  }
  if (reply.status === 404 || reply.status === 422) throw new Error('No public GitHub account by that name.')
  throw new Error(`GitHub answered ${reply.status}. Try again in a moment.`)
}

interface FoundRepo {
  name: string
  description: string | null
  homepage: string | null
  stargazers_count: number
}

interface FoundCommit {
  sha: string
  commit: { message: string; author: { name: string; date: string } }
  author: { login: string } | null
}

const toRaw = ({ sha, commit, author }: FoundCommit): RawCommit => {
  const [subject, ...rest] = commit.message.split('\n')
  return { sha, date: commit.author.date, author: author?.login ?? commit.author.name, subject, body: rest.join('\n') }
}

export async function lightUp(login: string, year: number, onProgress: (p: Progress) => void): Promise<{ year: Year; notes: YearNotes }> {
  const profile = await ask<{ login: string; name: string | null }>(`/users/${encodeURIComponent(login)}`)
  const query = encodeURIComponent(`user:${profile.login} created:${year}-01-01..${year}-12-31 fork:false`)
  const { items } = await ask<{ items: FoundRepo[] }>(`/search/repositories?q=${query}&sort=stars&per_page=${MOST_REPOS}`)
  if (!items.length) throw new Error(`${profile.login} has no public repos that started in ${year}.`)

  const owners = new Set([profile.login, profile.name ?? ''].map((n) => n.toLowerCase()))
  const shaping = { year, offsetMinutes: -Math.round(new Date().getTimezoneOffset() / 15) * 15, isOwner: (a: string) => owners.has(a.toLowerCase()) }
  let done = 0
  const readOne = async (repo: FoundRepo) => {
    const commits = await ask<FoundCommit[]>(`/repos/${profile.login}/${repo.name}/commits?per_page=100&since=${year}-01-01T00:00:00Z`)
    onProgress({ done: ++done, total: items.length, name: repo.name })
    const about = repo.description ?? ''
    return shapePot(
      { name: repo.name, about, site: repo.homepage ?? '', stars: repo.stargazers_count, contest: looksLikeContest(`${repo.name} ${about}`), commits: commits.map(toRaw) },
      shaping,
    )
  }
  const shaped = []
  for (let i = 0; i < items.length; i += AT_ONCE) shaped.push(...(await Promise.all(items.slice(i, i + AT_ONCE).map(readOne))))
  const burning = shaped.filter(({ pot }) => pot.sparks.length).sort((a, b) => a.pot.sparks[0].minute - b.pot.sparks[0].minute)
  if (!burning.length) throw new Error(`${profile.login} has no public commits in ${year}.`)
  return {
    year: { owner: profile.login, year, offsetMinutes: shaping.offsetMinutes, pots: burning.map((b) => b.pot) },
    notes: Object.fromEntries(burning.map((b) => [b.pot.name, b.note])),
  }
}
