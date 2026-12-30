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

const CONTEST = /hackathon|challenge|buildathon/i
const HELPERS = new Set(['claude', 'v0', 'agent-native'])

export const looksLikeContest = (text: string) => CONTEST.test(text)

const handOf = ({ author }: RawCommit, isOwner: (author: string) => boolean) => (isOwner(author) || HELPERS.has(author.toLowerCase()) ? Hand.Owner : Hand.Guest)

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
