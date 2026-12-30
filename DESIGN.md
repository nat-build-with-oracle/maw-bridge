# Bridge — design system

A departure hall, not a control room.

## World
A Solari split-flap board. Rows are physical drums that step through an
alphabet to reach a new value, so a status change is travel rather than a swap.
The surface is warm near-black because such a board is lit from the front and
its lacquer holds the light; a cool grey would read as a screen.

Anti-reference: god.buildwithoracle.com. Isometric rooms, per-session accent
palettes, many tabs. Bridge keeps its API and discards its look entirely.

## Palette
| Token | Value | Role |
|---|---|---|
| `--hall` | `#0b0908` | Page ground, warm near-black |
| `--rail` | `#14100c` | Row and panel surface |
| `--seam` | `#070505` | Gaps between rows |
| `--amber` | `#ffb224` | The one saturated hue: wordmark, cursor, working |
| `--ink` | `#f5ead8` | Primary text, 14.6:1 |
| `--ink-soft` | `#b3a48c` | Secondary, 7.1:1 |
| `--ink-faint` | `#8e8270` | Tertiary, 5.3:1 |
| `--blocked` | `#ff6a3d` | Blocked only, so it is never ambient |
| `--idle` | `#8a9a8f` | Idle |
| `--done` | `#7fb069` | Done, and an authenticated link |

Amber is the only saturated hue in ordinary use, which is what lets blocked own
red outright.

## Type
- **Archivo Variable** at `wdth 92` for prose and labels.
- **JetBrains Mono Variable** for every value: sessions, folders, engines,
  statuses, counts, pane output. Monospace here is measurement, not costume —
  the drums must be fixed-width to flip in place.
- Tabular numerals on all counts.

## The row
44px, one line: face, name, what it does, since when, state. Whoever waits
gets the question in full and a second line with the answers. A long name breaks
after a dash and never disappears. Its own name leads; the topic or number
that tells it from a twin, the folder, the team (when there is more than one) and
the computer stand small below it.

The face is 32px, one dull colour and one or two letters for one name
(`kit/people.ts`), so that nobody takes it for a state. Under a mouse it shows the
last 24 lines of the real screen.

## Motion
Two authored moments. A row whose place changes travels there in 420ms while the
others make room. And the flap. Each drum steps at 42ms through
` A-Z 0-9 -·:/`, so columns settle left to right because earlier drums have
less distance to cover. A glyph that is on no drum, such as a Thai letter with
its tone mark, lands whole after four steps. A settling drum picks up a leading-edge highlight.
`prefers-reduced-motion` sets the value directly with no travel.

And the arrival: whoever begins to wait travels up in 900ms, the name turns from
blank, and the row glows four times. With reduced motion it is only lighter.

Nothing else animates except the connection lamp while connecting.

## Layout
- Under 1200px a single column, 44px rows. From 1200px on two columns, 34px rows,
  28px buttons for a mouse; the question takes the width of its column.
- Whoever waits or works has a block of its own above the others, so that nobody
  of them lies below somebody who has finished. 23 of them fit on 1440x900.
- Under 560px the row folds: name, time and state, then the line, then the
  answers one below the other.
- Sort is waiting, working, done, idle; within each the newest change first,
  then the name. Those who are free, and shells, are folded into one
  line at the end.
- With a finger (`pointer: coarse`) every target is at least 44px. Nothing needs
  a hover.
- No news: the board turns grey and says since when.

## Browser surfaces
Selection, caret, focus ring, and scrollbar are all themed from the palette.

## Contrast
Every text role measured against its own computed background: lowest is 4.6:1,
all clear 4.5:1.
