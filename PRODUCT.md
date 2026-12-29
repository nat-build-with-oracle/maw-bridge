# Bridge — product context

## What it is
A single-screen operator board for a fleet of coding agents running under
`maw herdr serve`. It answers one question fast: which agent needs me now.

## Who uses it
One operator (Nat) watching 40-70 panes across a machine fleet, usually on a
second monitor, in a dim room, for hours.

## Mode
Operate. Scanability and honesty about connection state outrank expression.

## Product truths
- Session names arrive base64url-encoded from herdr. The checkout folder is the
  only human-readable identity, so it leads every row.
- Most servers want the key even to look; a demo server wants it only to type.
  No key, a wrong key and a browser that still asks for permission are three
  different sentences, and none of them is "no agents".
- Words must never reach the wrong agent. The cursor and the message sheet
  belong to an agent, and an answer goes out only while its question stands.
- A tokenless demo backend self-expires. The board must show it going away.
- The backend may be unreachable, or blocked outright by mixed content when an
  HTTPS page addresses an HTTP LAN host. Both are normal, and each needs its
  own message.

## Non-goals
- No spatial metaphor, no avatars, no game layer.
- No hard-coded fleet knowledge. Every name and colour derives from the API.
- The Worker proxies nothing and stores nothing.
