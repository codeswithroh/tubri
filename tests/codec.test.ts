import { describe, expect, it } from 'vitest'
import { fromBase64, pack, toUrlText, unpack } from '../src/lib/codec'
import { Hand, type Year } from '../src/lib/types'

const sample: Year = {
  owner: 'codeswithroh',
  year: 2026,
  offsetMinutes: 330,
  pots: [
    { name: 'চিঠি', stars: 0, contest: true, site: true, sparks: [{ minute: 398_211, hand: Hand.Solo, mark: '00af' }] },
    {
      name: 'tastemaker',
      stars: 679,
      contest: false,
      site: true,
      sparks: [
        { minute: 0, hand: Hand.WithClaude, mark: 'ffff' },
        { minute: 0, hand: Hand.Stranger, mark: '0000' },
        { minute: 525_599, hand: Hand.Solo, mark: '12ab' },
      ],
    },
    { name: 'empty', stars: 3, contest: false, site: false, sparks: [] },
  ],
}

describe('codec', () => {
  it('returns the same year it was given', () => {
    expect(unpack(pack(sample)).year).toEqual(sample)
  })

  it('ignores padding after the archive', () => {
    const padded = new Uint8Array(8192)
    padded.set(pack(sample))
    expect(unpack(padded).year).toEqual(sample)
  })

  it('keeps time zones west of UTC', () => {
    const west = { ...sample, offsetMinutes: -480 }
    expect(unpack(pack(west)).year.offsetMinutes).toBe(-480)
  })

  it('survives the trip through a link', () => {
    expect(unpack(fromBase64(toUrlText(pack(sample)))).year).toEqual(sample)
  })

  it('refuses bytes that are not an archive', () => {
    expect(() => unpack(new Uint8Array(64))).toThrow('not a Tubri archive')
    expect(() => unpack(pack(sample).slice(0, 40))).toThrow()
  })
})
