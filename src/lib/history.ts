import { minuteOfYear, daysIn, MINUTES_PER_DAY } from './calendar'
import { Hand, type Pot, type PotNote } from './types'

export interface RawCommit {
  sha: string
  date: string
  author: string
  subject: string
  body: string
}

export interface RawRepo {
  name: string
  about: string
  site: string
  stars: number
  contest: boolean
  commits: RawCommit[]
}

const CLAUDE = /co-authored-by:\s*claude/i
const CONTEST = /hackathon|challenge|buildathon/i
const MACHINE_AUTHORS = new Set(['claude', 'v0', 'agent-native'])

export const looksLikeContest = (text: string) => CONTEST.test(text)

export function handOf(commit: RawCommit, isOwner: (author: string) => boolean): Hand {
  if (MACHINE_AUTHORS.has(commit.author.toLowerCase()) || CLAUDE.test(commit.body)) return Hand.WithClaude
  return isOwner(commit.author) ? Hand.Solo : Hand.Stranger
}

interface Shaping {
  year: number
  offsetMinutes: number
  isOwner: (author: string) => boolean
}

export function shapePot(repo: RawRepo, { year, offsetMinutes, isOwner }: Shaping): { pot: Pot; note: PotNote } {
  const last = daysIn(year) * MINUTES_PER_DAY
  const dated = repo.commits
    .map((commit) => ({ commit, minute: minuteOfYear(commit.date, year, offsetMinutes) }))
    .filter(({ minute }) => minute >= 0 && minute < last)
    .sort((a, b) => a.minute - b.minute)
  return {
    pot: {
      name: repo.name,
      stars: repo.stars,
      contest: repo.contest,
      site: Boolean(repo.site),
      sparks: dated.map(({ commit, minute }) => ({ minute, hand: handOf(commit, isOwner), mark: commit.sha.slice(0, 4) })),
    },
    note: {
      about: repo.about,
      site: repo.site,
      commits: dated.map(({ commit }) => [commit.sha.slice(0, 10), commit.subject]),
    },
  }
}
