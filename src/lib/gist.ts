// What a terminal says in one line, read out of the lines the server streams
// anyway: what somebody does, since when, and what they ask.
//
// The shapes come from the real Claude Code (2.1.358). A question looks like
//
//   ────────────────────────────
//     Ask · Cover
//
//     Which of the three covers shall it be?
//     ❯ 1. The blue one
//          Calm, reads well from far away.
//       2. The orange one
//     ↑/↓ to navigate · enter to select · esc to cancel

export interface Option { n: string; words: string }

export interface Ask {
  question: string;
  /** What stands above the question: the command to allow, the header of the question. */
  about: string;
  options: Option[];
  /** Boxes to tick: a digit only ticks one, so it cannot be answered with one press. */
  boxes: boolean;
  /**
   * False when its beginning lies above the lines we were given: the first
   * answers, or the command that "Do you want to proceed?" is about. The rule
   * that Claude Code draws over every question is the proof that nothing is missing.
   */
  whole: boolean;
}

export interface Gist {
  line: string; time?: string; ask?: Ask;
  /** The command, when the question says nothing without it; it stands in the line too. */
  about?: string;
}

const RULE = /^\s*─{8,}/;
const DASHES = /^\s*╌{8,}/;
const OPTION = /^(\s*(?:[❯›>]\s*)?)(\d)\.\s+(\S.*?)\s*$/;
const BOX = /^\[[^\]]?\]\s*/;
const HINT = /\besc to (cancel|exit|go back)\b|\benter to (select|confirm)\b|\bto navigate\b/i;
const SPINNER = /^\s*[✻✽✶✳✢·*●⏺]\s+(.+?)…\s*\(((?:\d+[dhms]\s*)+)/;
const ENDED = /^\s*[✻✽✶✳✢·*●⏺]\s+\S+ for .*?\bdone (\d{1,2}):(\d{2})\s*([AP]M)?/i;
const SAID = /^\s*[⏺●•]\s+(\S.*?)\s*$/;
/** Claude Code draws a bar before each line that it quotes. */
const BAR = /^\s*│ ?/;
/** The clock of a question that ends by itself: "… block this request in 1:59, to …". */
const CLOCK = /(automatically\s+block\s+this\s+request)\s+in\s+[\d:]+[hms]?/g;
/** An answer that opens a text field: the digit alone does not answer. */
const OWN_WORDS = /^type something\b/i;

/** The same screen a second later is the same screen: a running clock is no news. */
export const still = (text: string) => text.replace(CLOCK, "$1 soon");

const indent = (line: string) => line.length - line.trimStart().length;

export function readAsk(text: string): Ask | undefined {
  const lines = text.replace(/\s+$/, "").split("\n");
  const last = lines.findLastIndex(line => OPTION.test(line));
  if (last < 0) return;
  // Below the last answer stand only its description and the hint. An input box
  // there means the numbers are an ordinary list in what somebody said.
  const below = lines.slice(last + 1);
  if (below.some(line => RULE.test(line) || /^\s*[❯›>]/.test(line))) return;
  if (!below.some(line => HINT.test(line))) return;

  const options: Option[] = [];
  let boxes = false, first = last, want = 0;
  for (let i = last; i >= 0; i--) {
    const hit = OPTION.exec(lines[i]);
    if (hit && (want === 0 || Number(hit[2]) === want)) {
      if (BOX.test(hit[3])) boxes = true;
      options.unshift({ n: hit[2], words: hit[3].replace(BOX, "") });
      first = i;
      want = Number(hit[2]) - 1;
      if (want === 0) break;
    } else if (lines[i].trim() && !RULE.test(lines[i]) && indent(lines[i]) < 4) break;
  }
  const numbered = options[0].n === "1";

  let end = first - 1;
  while (numbered && end >= 0 && !lines[end].trim()) end--;
  let start = end;
  while (numbered && start > 0 && lines[start - 1].trim() && !RULE.test(lines[start - 1]) && !DASHES.test(lines[start - 1])) start--;
  // paragraphs stay apart: "Bash command · Make a folder · mkdir made-up-folder"
  const plain = (part: string[]) => part.map(line => (DASHES.test(line) ? "" : line.replace(BAR, "").trim())).join("\n")
    .split(/\n{2,}/).map(words => words.replace(/\n/g, " ").trim()).filter(Boolean).join(" · ");
  const question = numbered && end >= 0 && !RULE.test(lines[end]) ? plain(lines.slice(start, end + 1)) : "";
  const top = lines.slice(0, Math.max(start, 0)).findLastIndex(line => RULE.test(line));
  return {
    question: still(question), about: top >= 0 ? still(plain(lines.slice(top + 1, start))) : "",
    options, boxes, whole: numbered && top >= 0,
  };
}

/** The answers one press can give. */
export const pressable = (ask: Ask): Option[] =>
  ask.boxes || !ask.whole ? [] : ask.options.filter(option => !OWN_WORDS.test(option.words));

/** Two screens show the same question when all of its words are the same. */
export const sameAsk = (a: Ask | undefined, b: Ask | undefined): boolean =>
  !!a && !!b && a.about === b.about && a.question === b.question
  && a.options.map(o => o.n + o.words).join("\n") === b.options.map(o => o.n + o.words).join("\n");

export function gist(text: string | undefined, now = new Date()): Gist {
  if (!text) return { line: "" };
  const ask = readAsk(text);
  if (ask) {
    // "Do you want to proceed?" says nothing without the command it is about.
    const bare = !ask.question || /^do you want to (proceed|make this edit|continue)/i.test(ask.question);
    return bare && ask.about ? { line: `${ask.about} · ${ask.question}`, about: ask.about, ask } : { line: ask.question, ask };
  }
  const lines = text.replace(/\s+$/, "").split("\n");
  const said = lines.findLastIndex(line => SAID.test(line) && !SPINNER.test(line) && !ENDED.test(line));
  let words = "";
  if (said >= 0) {
    words = SAID.exec(lines[said])![1];
    // a sentence that was wrapped goes on, indented, on the next lines
    for (let i = said + 1; i < lines.length && /^\s{2,}[^\s⎿│]/.test(lines[i]) && words.length < 160; i++) words += ` ${lines[i].trim()}`;
    words = words.replace(/ · \d+[hms]$/, "");
  }
  const spin = lines.map(line => SPINNER.exec(line)).findLast(hit => !!hit);
  if (spin) {
    // "Garnishing" is only a mood; "Editing pages/front.ts" is news
    return { line: spin[1].includes(" ") || !words ? spin[1] : words, time: short(seconds(spin[2])) };
  }
  const ended = lines.map(line => ENDED.exec(line)).findLast(hit => !!hit);
  if (!ended) return { line: words };
  const hour = ended[3] ? Number(ended[1]) % 12 + (/pm/i.test(ended[3]) ? 12 : 0) : Number(ended[1]);
  const ago = (now.getHours() * 60 + now.getMinutes() - hour * 60 - Number(ended[2]) + 1440) % 1440;
  return { line: words, time: short(ago * 60) };
}

const UNIT: Record<string, number> = { d: 86400, h: 3600, m: 60, s: 1 };
const seconds = (words: string) =>
  [...words.matchAll(/(\d+)([dhms])/g)].reduce((sum, [, n, unit]) => sum + Number(n) * UNIT[unit], 0);

export const short = (s: number): string =>
  s < 60 ? `${Math.max(0, Math.floor(s))}s` : s < 3600 ? `${Math.floor(s / 60)}m`
    : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
