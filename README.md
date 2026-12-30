# Bridge

[![Open Bridge](https://img.shields.io/badge/Open_Bridge-ffb224?style=for-the-badge&logoColor=black)](https://bridge.buildwithoracle.com)
[![Build your own](https://img.shields.io/badge/Build_your_own-2ea44f?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Soul-Brews-Studio/maw-ui-template/generate)

A departure board for a fleet of agents. It reads `maw herdr serve` and gives
every agent one line: who it is, what it does, since when, and its state, which
flips when it changes. Whoever waits for you stands on top, with the question
and its answers as buttons.

![board](docs/board.png)

```
bridge.buildwithoracle.com
```

## Pointing it at a fleet

A link may name another server with `?host=`: the page asks first, and the key goes only to the server it was typed for. It is then stripped from the address bar, so a
reload is not a re-configuration. Press <kbd>h</kbd> to change it later, or
leave it unset to read whatever origin served the page.

The key is what stands in the token file of the server. You type it once, with
<kbd>t</kbd>; it stays in your browser and goes only to that server. A server
started with `--insecure-no-token` lets you look without it, but not type.

### Safari and the iPad

Safari, and every browser on an iPad, does not let an https page call
`http://localhost`; and on an iPad `localhost` would be the iPad. Chrome on the
Mac where the agents live works. Everywhere else the server needs an https
address of its own on your tailnet, such as
`https://your-mac.your-tailnet.ts.net`, which `tailscale serve` gives it, and it
has to let that name in (Soul-Brews-Studio/maw-herdr-plugin#151). Enter that
address with <kbd>h</kbd>.

```bash
# read-only, self-expiring, no token
# watching from https://bridge.buildwithoracle.com — name it, or the backend answers 403
maw herdr serve --insecure-no-token --listen 127.0.0.1:3488 --demo-minutes 60 \
  --allow-origin https://village.buildwithoracle.com \
  --allow-origin https://bridge.buildwithoracle.com

# from a page you are serving yourself, loopback is already allowed
maw herdr serve --insecure-no-token --listen 127.0.0.1:3488 --demo-minutes 60

# full operator access
maw herdr serve --token-file ~/.maw-herdr-token --listen 127.0.0.1:3456
```

Loopback pages and `god.buildwithoracle.com` are allowed without asking. Any
other site has to be named with `--allow-origin`, because an allowed origin can
read every pane the server can see. Requests appear in the server's output as
they happen, so a page that stays offline tells you whether it was refused or
never arrived at all.

## The line

What an agent does, and since when, is read out of the 15 terminal lines the
server streams anyway (`kit/screen.ts`). A question is recognised on the
screen too, because herdr calls some of them "done".

The face on the left is one colour and one or two letters for one name. Under a
mouse it shows the last lines of the real screen. Click the row, or press
<kbd>⏎</kbd>, for the full terminal, still streaming, with a line to type back
into it.

Whoever waits or works stands in a block of its own, in two columns from 1200 px
on. Those who are free are one line, "29 free"; press it, or search, to see them.

An agent on another computer can be looked at only. When the server names its
conversation, its row has "Open in Oracle Desk".

## Answering

For a question of Claude Code the numbered answers are buttons on the row, and
<kbd>1</kbd> to <kbd>9</kbd> press them for the agent under the cursor. The digit
goes over the open socket as one key without Enter, which is how Claude Code
takes it (tried with 2.1.358).

Before it goes, Bridge reads the screen once more, and sends nothing when the
question has changed: a digit that arrives late would land in the input box, or
answer the next question. Questions with boxes to tick, answers in your own
words and other engines are shown, but answered in their own window.

The cursor belongs to an agent, not to a row. It stays with that agent when the
order changes, and a message goes to whom its sheet was opened for.

## Across the room

<kbd>f</kbd> fills the screen with those who wait or work, as large as fits, and
keeps it awake. When somebody begins to wait, the row travels up and glows, and
its letters turn. With the sound on a few soft flaps fall; it is off until you
want it, and after a reload the browser lets it sound only once you have pressed
something.

## Streaming

One WebSocket. Rows in sight, and whoever changed and was not looked at yet, get
a 15-line preview: up to 30 at a time, or 16 when the server is an older one. The
open terminal streams 80 lines. If the socket cannot open, Bridge polls and says
so. Ten seconds after the page is hidden it closes the socket and only asks every
15 seconds who waits; the number stands in the title of the tab.

## Keys

| Key | Does |
|---|---|
| <kbd>⌘K</kbd> <kbd>/</kbd> | Find by name, team, state, folder or computer; several words, any order; <kbd>⏎</kbd> opens |
| <kbd>j</kbd> <kbd>k</kbd> | Move the cursor |
| <kbd>g</kbd> <kbd>G</kbd> | First and last row |
| <kbd>1</kbd> … <kbd>9</kbd> | Answer the one under the cursor |
| <kbd>⏎</kbd> | Open the full terminal |
| <kbd>s</kbd> | Write to it; <kbd>⌘⏎</kbd> sends |
| <kbd>w</kbd> | Wake it |
| <kbd>f</kbd> | Full screen, for a screen across the room |
| <kbd>m</kbd> <kbd>l</kbd> | Sound when somebody begins to wait; Thai or English |
| <kbd>h</kbd> <kbd>t</kbd> | Server, key |
| <kbd>?</kbd> | Key map |

## Why it is not god

[god.buildwithoracle.com](https://god.buildwithoracle.com) is a place you
explore: isometric rooms, a dozen views, an agent you find by knowing which tab
it lives in. Bridge is an instrument you read. One screen, no tabs, every agent
on it, sorted so blocked comes first.

It shares god's API contract exactly, including `?host=`, so both can watch the
same fleet at the same time.

Folder leads every row because it is the only part an operator recognises:
herdr encodes session names, so the raw id is base64url and identifies nothing
to a human. The id is still there, in the pane header, where you need it to
address the agent.

## Develop

```bash
bun install
bun run dev
bun test
bun run build
bun run deploy   # Cloudflare Workers, static assets only
```

It deploys as static assets only, with no Worker script: Cloudflare serves
files directly, so there is nothing that could see fleet data or hold a token.
Headers come from `public/_headers`, and SPA deep links from
`not_found_handling`.
