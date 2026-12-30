#!/bin/sh
# give.sh TARGET: copies the kit there, for example kit/give.sh ../maw-village/src/kit
# Change the kit only here, with a recorded screen as proof; then: node kit/check.mjs --lock
set -eu
[ $# -eq 1 ] || { echo "usage: $0 TARGET" >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd)
node "$here/check.mjs" || { echo "Not given. If the change is meant: node kit/check.mjs --lock" >&2; exit 1; }
if [ -d "$1" ] && [ -n "$(ls -A "$1")" ] && [ ! -f "$1/kit.lock" ]; then
  echo "$1 has files and no kit.lock: not a copy of the kit. Nothing was written." >&2; exit 1
fi
mkdir -p "$1/screens"
to=$(cd "$1" && pwd)
[ "$to" != "$here" ] || { echo "That is the kit itself." >&2; exit 1; }
cp "$here"/*.ts "$here/check.mjs" "$here/kit.lock" "$to/"
cp "$here"/screens/*.txt "$to/screens/"
# says what an older kit left behind, and takes nothing away itself
node "$to/check.mjs"
