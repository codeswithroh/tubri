import { writeFileSync } from 'node:fs'

const POT = 'M22 40h20l-1.6 3.4c7 2.2 11.1 6.6 11.1 11.3C51.5 60.4 46 63 40 63H24c-6 0-11.5-2.6-11.5-8.3 0-4.7 4.1-9.1 11.1-11.3z'
const ARMS = [
  { angle: 0, reach: 34, dots: 5 },
  { angle: 0.42, reach: 31, dots: 4 },
  { angle: -0.42, reach: 31, dots: 4 },
  { angle: 0.86, reach: 26, dots: 3 },
  { angle: -0.86, reach: 26, dots: 3 },
]

const dots = ARMS.flatMap(({ angle, reach, dots: count }) =>
  Array.from({ length: count }, (_, i) => {
    const t = (i + 1) / count
    const x = 32 + Math.sin(angle * (0.45 + 0.75 * t)) * reach * t
    const y = 35.5 - Math.cos(angle * (0.45 + 0.75 * t)) * reach * t
    return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(1.45 + t * 1.35).toFixed(2)}"/>`
  }),
).join('')

const mark = (pot: string, spark: string, band: string) =>
  `<g fill="${spark}">${dots}</g><path fill="${pot}" d="${POT}"/><path d="M17.5 52.6c9.6 2.6 19.4 2.6 29 0" fill="none" stroke="${band}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="0.1 4.6"/>`

const svg = (body: string, box = '0 0 64 64') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>\n`

writeFileSync('public/mark.svg', svg(mark('#f1e4c8', '#ffb52e', '#1c39b4')))
writeFileSync('public/mark-on-cream.svg', svg(mark('#1c39b4', '#c4512d', '#f1e4c8')))
writeFileSync('public/icon.svg', svg(`<rect x="-6" y="-6" width="76" height="76" rx="18" fill="#1c39b4"/>${mark('#f1e4c8', '#ffb52e', '#1c39b4')}`, '-6 -6 76 76'))
