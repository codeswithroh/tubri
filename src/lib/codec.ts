import { Hand, type Pot, type Spark, type Year } from './types'

const MAGIC = 'TBR2'
const CONTEST = 1
const SITE = 2
const HAND_BITS = 1
const QUARTER_HOUR = 15

class Writer {
  private bytes: number[] = []

  get length() {
    return this.bytes.length
  }

  byte(value: number) {
    this.bytes.push(value & 0xff)
  }

  u16(value: number) {
    this.byte(value >> 8)
    this.byte(value)
  }

  varint(value: number) {
    let rest = value
    while (rest > 0x7f) {
      this.byte((rest % 128) | 0x80)
      rest = Math.floor(rest / 128)
    }
    this.byte(rest)
  }

  text(value: string) {
    const encoded = new TextEncoder().encode(value)
    this.varint(encoded.length)
    encoded.forEach((b) => this.byte(b))
  }

  finish() {
    return Uint8Array.from(this.bytes)
  }
}

class Reader {
  private at = 0

  constructor(private bytes: Uint8Array) {}

  get position() {
    return this.at
  }

  byte() {
    if (this.at >= this.bytes.length) throw new Error('The archive ends too early')
    return this.bytes[this.at++]
  }

  u16() {
    return (this.byte() << 8) | this.byte()
  }

  varint() {
    let value = 0
    let scale = 1
    for (;;) {
      const b = this.byte()
      value += (b & 0x7f) * scale
      if (b < 0x80) return value
      scale *= 128
    }
  }

  text() {
    const length = this.varint()
    return new TextDecoder().decode(Uint8Array.from({ length }, () => this.byte()))
  }
}

export interface PotRange {
  start: number
  end: number
}

export interface Unpacked {
  year: Year
  ranges: PotRange[]
  size: number
}

const flagsOf = (pot: Pot) => (pot.contest ? CONTEST : 0) | (pot.site ? SITE : 0)

function writePot(out: Writer, pot: Pot) {
  out.text(pot.name)
  out.byte(flagsOf(pot))
  out.varint(pot.stars)
  out.varint(pot.sparks.length)
  let previous = 0
  for (const spark of pot.sparks) {
    out.varint((spark.minute - previous) * (1 << HAND_BITS) + spark.hand)
    out.u16(parseInt(spark.mark, 16))
    previous = spark.minute
  }
}

function readPot(from: Reader): Pot {
  const name = from.text()
  const flags = from.byte()
  const stars = from.varint()
  const count = from.varint()
  let minute = 0
  const sparks = Array.from({ length: count }, (): Spark => {
    const packed = from.varint()
    minute += Math.floor(packed / (1 << HAND_BITS))
    return { minute, hand: (packed % (1 << HAND_BITS)) as Hand, mark: from.u16().toString(16).padStart(4, '0') }
  })
  return { name, stars, contest: (flags & CONTEST) > 0, site: (flags & SITE) > 0, sparks }
}

export function pack(year: Year): Uint8Array {
  const out = new Writer()
  out.u16(year.year)
  out.byte(year.offsetMinutes / QUARTER_HOUR)
  out.text(year.owner)
  out.varint(year.pots.length)
  year.pots.forEach((pot) => writePot(out, pot))
  const body = out.finish()
  const head = new Writer()
  ;[...MAGIC].forEach((c) => head.byte(c.charCodeAt(0)))
  head.u16(body.length)
  return Uint8Array.from([...head.finish(), ...body])
}

export function unpack(bytes: Uint8Array): Unpacked {
  const from = new Reader(bytes)
  const magic = String.fromCharCode(...Array.from({ length: MAGIC.length }, () => from.byte()))
  if (magic !== MAGIC) throw new Error('This is not a Tubri archive')
  const bodyLength = from.u16()
  const size = MAGIC.length + 2 + bodyLength
  const year = from.u16()
  const offsetMinutes = ((from.byte() << 24) >> 24) * QUARTER_HOUR
  const owner = from.text()
  const ranges: PotRange[] = []
  const pots = Array.from({ length: from.varint() }, () => {
    const start = from.position
    const pot = readPot(from)
    ranges.push({ start, end: from.position })
    return pot
  })
  if (from.position !== size) throw new Error('The archive length does not match its contents')
  return { year: { owner, year, offsetMinutes, pots }, ranges, size }
}

export const toUrlText = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

export const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
