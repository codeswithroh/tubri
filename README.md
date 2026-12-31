<div align="center">
  <img src="public/icon.svg" width="96" alt="Tubri logo: a clay pot throwing sparks" />

# Tubri

**Every project I started in 2026 is a clay-pot firework. Every commit is one spark.**

**[Open it](https://tubri.vercel.app)** · [The year](#the-year) · [The yard](#the-yard) · [Solana](#where-the-year-is-kept) · [Run it](#run-it) · [Limits](#limits)

<img src="docs/hero.jpg" alt="Clay-pot fireworks burning in a ring around one person, under the line: I lit 72 fireworks this year. Most were out in 2 days." />
</div>

A *tubri* (তুবড়ি) is a Bengali firework: a clay pot packed with powder and lit from the top. [Makardah village](https://ruralindiaonline.org/article/the-tubri-competition) in Howrah has held a contest for them, scored from a rooftop. I used the same three scores on my own year.

| In the contest | In my year |
| --- | --- |
| How high it goes | Commits in the project |
| How bright it burns | Stars on GitHub |
| How long it lasts | Days I came back to it |

Built for the [DEV New Year Challenge](https://dev.to/challenges/new-year-2026-12-30).

## Contents

- [The year](#the-year)
- [The yard](#the-yard)
- [Where the year is kept](#where-the-year-is-kept)
- [How it works](#how-it-works)
- [Run it](#run-it)
- [Limits](#limits)
- [Credits](#credits)

## The year

Scroll walks you once around the ring, from January to December. A spark's position depends only on the date, so when you stop scrolling, the sparks stop in the air. Point at one and it shows its commit message.

<img src="docs/september.jpg" alt="12 September: the pot called smart-money-tape throws the highest fountain of the year" />

## The yard

- Arrange the pots by date, by height or by how long they burned.
- Open any pot for its commits, its calendar and its links.
- Drag the timeline to any day, or play the year in 40 seconds.
- Spot the few mint-green sparks, which are commits by other people.
- Type a GitHub name to light that person's public 2026. It runs in your browser with no login, and nothing is stored.
- Copy a link that holds a whole year inside it, or save a picture.

<img src="docs/pot.jpg" alt="The yard with one pot open, showing its commits and calendar" />

## Where the year is kept

The year is packed into a small binary format: each pot's name and stars, and each spark's minute, whether someone else made it, and short commit id. Those bytes go into a Solana [address lookup table](https://solana.com/docs/advanced/lookup-tables), 32 at a time, in the slots meant for addresses. A lookup table can be frozen, which removes its owner for good. After that, nobody can change the year, me included. This is mine: [`74KD…MPXv`](https://explorer.solana.com/address/74KDF6xfPFLh5mSd2jwn9DGhDUAMbK6mMDoJC3iRMPXv?cluster=devnet), 5,553 bytes for 72 pots and 1,340 sparks.

The site reads the table back over plain JSON-RPC and draws from what it gets. If Solana does not answer in 2.5 seconds, it draws the copy that ships with the page and says so.

## How it works

```mermaid
flowchart LR
  A[Public GitHub history] -->|scripts/gather.ts| B[Packed year]
  B -->|scripts/freeze.ts| C[(Frozen lookup table)]
  C -->|getAccountInfo| D[Unpack in the browser]
  D --> E[Sparks on the GPU]
  F[Visitor's GitHub name] --> D
```

| Folder | What is in it |
| --- | --- |
| `src/lib` | The packed format, calendar, GitHub and Solana readers |
| `src/scene` | The ring, pots, sparks and camera, in three.js |
| `src/story` | The scroll from January to December |
| `src/yard` | The part you can explore |
| `scripts` | Gather the year, freeze it, and check the site in a browser |

## Run it

Needs Node 22 and git.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run gather` | Reads a year of public repos. Add a GitHub name and a year to change whose |
| `npm run freeze -- --keep-open` | Writes the year to Solana devnet without freezing it |
| `npm run freeze -- --save` | Writes it, freezes it and points the site at it |
| `npm test` | Tests the packed format |
| `npm run check` | Drives the site in Chrome. Start `npm run dev` first |

`freeze` makes a throwaway key in `.keys/`, which git ignores, and needs a little test SOL.

## Limits

- The table is on Solana's test network, which can be reset. The bundled copy covers that day.
- Whether a project was for a contest is worked out from its README, with a few fixed by hand in `src/data/contests.json`.
- For visitors, GitHub allows 60 lookups an hour without a login. The yard shows up to 40 repos and the latest 100 commits in each.

## Credits

[three.js](https://threejs.org), [Lenis](https://lenis.dev), [Phosphor icons](https://phosphoricons.com), and the typefaces [Anek Bangla](https://github.com/EkType/Anek) and Tiro Bangla.

[MIT](LICENSE)
