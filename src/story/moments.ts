export interface Moment {
  pot: string
  day: number
  title: string
  text: string
}

const day = (month: number, date: number) => (Date.UTC(2026, month - 1, date) - Date.UTC(2026, 0, 1)) / 86_400_000

export const MOMENTS: Moment[] = [
  { pot: 'jfuf', day: day(2, 2), title: 'The first pot', text: 'jfuf. Three commits on one Monday in February, and none after that.' },
  { pot: 'gratitude-wall', day: day(3, 1), title: '38 sparks in a day', text: 'gratitude-wall got two commits on a Saturday and 38 on the Sunday. That was its whole life.' },
  { pot: 'tastemaker', day: day(7, 10), title: 'It looked like the others', text: 'tastemaker. I came back to it on 26 different days. I did that for nothing else this year.' },
  { pot: 'smart-money-tape', day: day(9, 11), title: 'The highest', text: 'smart-money-tape: 133 commits, 112 of them in four days. It has no stars.' },
  { pot: 'chithi', day: day(10, 4), title: 'One spark', text: 'chithi reads bills and forwards aloud for my mom, who reads Bengali, not English. One commit. 33 people liked the post about it.' },
  { pot: 'overturn', day: day(10, 30), title: 'Eight pots in four days', text: 'The end of October. Six of the eight were for contests.' },
  { pot: 'thin-ice', day: day(12, 24), title: '67 sparks', text: 'December 24 was my busiest day of the year.' },
]
