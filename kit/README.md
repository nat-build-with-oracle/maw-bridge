# The kit

What Bridge has learned about reading a terminal, for every page that shows the same fleet, so that all of
them say the same with the same colours. Plain TypeScript, no dependency, no React.

| file | what |
|---|---|
| `states.ts` | the five states: order, words (English, Thai), colours as `--state-blocked` … (`stateCSS()`, `stateVars("dark")`) |
| `screen.ts` | `gist(text)`: one line of what somebody does or asks, and since when; `readAsk`, `sameAsk`, `pressable`, `mask` |
| `people.ts` | `toPeople(sessions)`, `isShell`, `canPress`, `face`, `deskLink` |
| `find.ts` | `matches`, `inOrder`, `front(people, 6, memory)`: those at work or waiting, and "+3" |
| `answer.ts` | `answer(person, shown, digit, { look, press })`, and `says(code, name)` when it says no |
| `screens/` | recorded screens of Claude Code 2.1.358, for the tests |

## Take it over

```bash
kit/give.sh ../maw-village/src/kit
```

It copies, and never deletes. Put `"allowImportingTsExtensions": true` into `tsconfig.json` (with `noEmit`), and
one test into your repo:

```ts
import { wrong } from "../src/kit/check.mjs";
test("the kit is an unchanged copy", () => expect(wrong()).toEqual([]));
```

Never edit a copy. Change the kit here, with a recorded screen as proof, then `node kit/check.mjs --lock`.

## Rules that go with it

- State comes from the server's `status` in each push. `gist(text).ask` says what is asked, not that somebody waits.
- `target` (`session:window`) is the address, `id` the conversation. Never act on a row number or a name.
- A question with `whole: false` lacks its beginning, perhaps its command. Read `/api/capture` once and take that.
- `shown` in `answer()` is the question that was in front of the person's eyes, never one read afresh.
- Masking is the best we can, not a promise.
- The colours are marks. Small words in them are too faint on white, and `idle` is too dark on black.
