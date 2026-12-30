import { fromBase64, unpack, type Unpacked } from './codec'
import { readTable, TABLE_PROGRAM } from './table'

export const DEVNET = 'https://api.devnet.solana.com'

export interface ChainYear extends Unpacked {
  bytes: Uint8Array
  frozen: boolean
  slot: bigint
  tookMs: number
}

export async function readYear(address: string, endpoint = DEVNET): Promise<ChainYear> {
  const started = performance.now()
  const reply = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getAccountInfo',
      params: [address, { encoding: 'base64', commitment: 'confirmed' }],
    }),
  })
  if (!reply.ok) throw new Error(`Solana answered ${reply.status}`)
  const { result, error } = await reply.json()
  if (error) throw new Error(error.message)
  if (!result?.value) throw new Error('No account at this address')
  if (result.value.owner !== TABLE_PROGRAM) throw new Error('This account is not a lookup table')
  const table = readTable(fromBase64(result.value.data[0]))
  return { ...unpack(table.data), bytes: table.data, frozen: table.frozen, slot: table.slot, tookMs: performance.now() - started }
}

export const explorerLink = (address: string) => `https://explorer.solana.com/address/${address}?cluster=devnet`
