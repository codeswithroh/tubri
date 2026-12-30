export const SLOT_BYTES = 32
export const MAX_SLOTS = 256
export const TABLE_BYTES = SLOT_BYTES * MAX_SLOTS
export const TABLE_PROGRAM = 'AddressLookupTab1e1111111111111111111111111'

const META_BYTES = 56
const AUTHORITY_TAG = 21
const ACTIVE = 0xffff_ffff_ffff_ffffn

export interface Table {
  data: Uint8Array
  frozen: boolean
  slot: bigint
}

export function readTable(account: Uint8Array): Table {
  const view = new DataView(account.buffer, account.byteOffset, account.byteLength)
  if (view.getUint32(0, true) !== 1) throw new Error('This account is not a lookup table')
  if (view.getBigUint64(4, true) !== ACTIVE) throw new Error('This lookup table was switched off')
  return { data: account.slice(META_BYTES), frozen: account[AUTHORITY_TAG] === 0, slot: view.getBigUint64(12, true) }
}

export function toSlots(bytes: Uint8Array): Uint8Array[] {
  const count = Math.ceil(bytes.length / SLOT_BYTES)
  if (count > MAX_SLOTS) throw new Error(`${bytes.length} bytes is more than one table can hold (${TABLE_BYTES})`)
  return Array.from({ length: count }, (_, i) => {
    const slot = new Uint8Array(SLOT_BYTES)
    slot.set(bytes.subarray(i * SLOT_BYTES, (i + 1) * SLOT_BYTES))
    return slot
  })
}
