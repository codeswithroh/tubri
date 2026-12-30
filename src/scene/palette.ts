import { Color } from 'three'

export const HEX = {
  night: '#0f1f6b',
  cobalt: '#1c39b4',
  cream: '#f1e4c8',
  clay: '#c4512d',
  marigold: '#ffb52e',
  ember: '#ff5a2b',
  mint: '#7be8c0',
} as const

export const INK = Object.fromEntries(Object.entries(HEX).map(([k, v]) => [k, new Color(v)])) as Record<keyof typeof HEX, Color>
