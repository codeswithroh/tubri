import chain from '../data/chain.json'
import bundled from '../data/year.json'
import { fromBase64, unpack } from './codec'
import { readYear, type ChainYear } from './solana'
import type { PotNote, Year, YearNotes } from './types'

export const TABLE = chain.table
export const RENT_SOL = chain.rentSol
export const BUNDLED_BYTES = fromBase64(bundled.packed)

export const bundledYear = () => unpack(BUNDLED_BYTES)
export const chainYear = (): Promise<ChainYear> => (TABLE ? readYear(TABLE) : Promise.reject(new Error('Not on Solana yet')))

let notes: Promise<YearNotes> | undefined
export const ownNotes = () => (notes ??= fetch('/notes.json').then((r) => r.json()))

export type NoteReader = (potName: string) => Promise<PotNote | undefined>

export const ownNoteReader: NoteReader = async (name) => (await ownNotes())[name]
export const readerFrom = (found: YearNotes): NoteReader => async (name) => found[name]

export const isOwn = (year: Year) => year.owner === bundledYear().year.owner
