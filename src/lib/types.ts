export enum Hand {
  Solo = 0,
  WithClaude = 1,
  Stranger = 2,
}

export interface Spark {
  minute: number
  hand: Hand
  mark: string
}

export interface Pot {
  name: string
  stars: number
  contest: boolean
  site: boolean
  sparks: Spark[]
}

export interface Year {
  owner: string
  year: number
  offsetMinutes: number
  pots: Pot[]
}

export interface PotNote {
  about: string
  site: string
  commits: [sha: string, subject: string][]
}

export type YearNotes = Record<string, PotNote>
