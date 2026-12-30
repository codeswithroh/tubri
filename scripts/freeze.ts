import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import {
  AddressLookupTableProgram,
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  sendAndConfirmTransaction,
  Transaction,
  type TransactionInstruction,
} from '@solana/web3.js'
import { fromBase64, unpack } from '../src/lib/codec'
import { DEVNET, readYear } from '../src/lib/solana'
import { toSlots } from '../src/lib/table'

const ENDPOINT = process.env.SOLANA_RPC ?? DEVNET
const KEY_FILE = process.env.SOLANA_KEY ?? '.keys/payer.json'
const SLOTS_PER_SEND = 28
const KEEP_OPEN = process.argv.includes('--keep-open')
const SAVE = process.argv.includes('--save')

async function loadPayer() {
  if (existsSync(KEY_FILE)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(KEY_FILE, 'utf8'))))
  const fresh = await Keypair.generate()
  mkdirSync('.keys', { recursive: true })
  writeFileSync(KEY_FILE, JSON.stringify([...fresh.secretKey]), { mode: 0o600 })
  return fresh
}

const connection = new Connection(ENDPOINT, 'confirmed')
const payer = await loadPayer()

async function ensureFunds(needed: number) {
  if ((await connection.getBalance(payer.publicKey)) >= needed) return
  const signature = await connection.requestAirdrop(payer.publicKey, LAMPORTS_PER_SOL)
  const latest = await connection.getLatestBlockhash()
  await connection.confirmTransaction({ signature, ...latest }, 'confirmed')
}

const send = (...steps: TransactionInstruction[]) =>
  sendAndConfirmTransaction(connection, new Transaction().add(...steps), [payer], { commitment: 'confirmed' })

const bytes = fromBase64(JSON.parse(readFileSync('src/data/year.json', 'utf8')).packed)
const slots = toSlots(bytes)
const rent = Number(await connection.getMinimumBalanceForRentExemption(56 + slots.length * 32))
await ensureFunds(rent + 0.01 * LAMPORTS_PER_SOL)

const recentSlot = BigInt(await connection.getSlot('finalized')) - 1n
const who = { authority: payer.publicKey, payer: payer.publicKey }
const [create, table] = await AddressLookupTableProgram.createLookupTable({ ...who, recentSlot })
const signatures = [await send(create)]
console.log('table', table.toBase58())

for (let i = 0; i < slots.length; i += SLOTS_PER_SEND) {
  const addresses = slots.slice(i, i + SLOTS_PER_SEND).map((slot) => new PublicKey(slot))
  signatures.push(await send(AddressLookupTableProgram.extendLookupTable({ ...who, lookupTable: table, addresses })))
  console.log(`wrote ${Math.min(i + SLOTS_PER_SEND, slots.length)} of ${slots.length} slots`)
}

if (!KEEP_OPEN) {
  signatures.push(await send(AddressLookupTableProgram.freezeLookupTable({ authority: payer.publicKey, lookupTable: table })))
}

const back = await readYear(table.toBase58(), ENDPOINT)
const same = JSON.stringify(back.year) === JSON.stringify(unpack(bytes).year)
if (!same) throw new Error('The chain returned a different year')
console.log({ table: table.toBase58(), bytes: bytes.length, slots: slots.length, frozen: back.frozen, same, rentSol: rent / LAMPORTS_PER_SOL })

if (SAVE) {
  writeFileSync('src/data/chain.json', JSON.stringify({ table: table.toBase58(), rentSol: rent / LAMPORTS_PER_SOL, signatures }, null, 2))
}
