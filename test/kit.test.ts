import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { answer, codeOf, says } from "../kit/answer.ts";
import { wrong } from "../kit/check.mjs";
import { front, frontMemory, matches } from "../kit/find.ts";
import { deskLink, face, isShell, toPeople, type Person } from "../kit/people.ts";
import { gist, mask, pressable, readAsk, sameAsk } from "../kit/screen.ts";
import { noWord, STATES, stateCSS, stateOf, stateVars } from "../kit/states.ts";

const kit = new URL("../kit/", import.meta.url).pathname;
const screen = (name: string) => readFileSync(join(kit, "screens", `${name}.txt`), "utf8");

// question · how many answers it has · how many one press can give · boxes
const RECORDED: Record<string, [string, number, number, boolean] | null> = {
  "answered": null,
  "keys-in-words": null,
  "boxes": ["Which fruits do you like?", 4, 0, true],
  "boxes-narrow": ["Which of these long jobs shall run tonight", 4, 0, true],
  "boxes-odd-words": ["Two plans: 1. the short one 2. the long one", 4, 0, true],
  "boxes-on-submit": ["Which fruits do you like?", 4, 0, true],
  "boxes-own-words": ["Which fruits do you like?", 4, 0, true],
  "one-of-several-questions": ["Which fruits do you like?", 4, 0, true],
  "planning": ["Which fruits do you like?", 4, 0, true],
  "countdown": ["Do you want to proceed?", 2, 2, false],
  "countdown-narrow": ["Do you want to proceed?", 2, 2, false],
  "permission": ["Do you want to proceed?", 4, 4, false],
  "one-answer-number-question": ["1. or 2.?", 3, 2, false],
  "one-answer-odd-words": ["Two plans: 1. the short one 2. the long one Which do you want to confirm?", 4, 3, false],
  "one-answer-own-line": ["Which colour do you like?", 4, 3, false],
  "review": ["Fruits:  Apple Colour:  Green", 2, 2, false],
  "review-nothing": ["Fruits:  Not answered", 2, 2, false],
  // answers without digits are shown and never pressed
  "list-to-scroll": ["Resume a session", 3, 0, false],
  "trust": ["Trust this folder?", 2, 0, false],
  "trust-repository": ["Trust this repository?", 2, 0, false],
};

describe("the recorded screens", () => {
  test("are all in the list", () => {
    expect(readdirSync(join(kit, "screens")).sort()).toEqual(Object.keys(RECORDED).map(name => `${name}.txt`).sort());
  });
  for (const [name, wanted] of Object.entries(RECORDED)) {
    test(name, () => {
      const ask = readAsk(screen(name));
      if (!wanted) { expect(ask).toBeUndefined(); return; }
      const [question, answers, presses, boxes] = wanted;
      expect(ask!.question).toStartWith(question);
      expect([ask!.whole, ask!.boxes, ask!.options.length, pressable(ask!).length]).toEqual([true, boxes, answers, presses]);
      expect(ask!.question + ask!.about).not.toMatch(/[│─╌]/);
    });
  }
});

describe("secrets", () => {
  const made = ["Bearer madeupmadeup1234", "sk-madeup-0123456789abcd", "ghp_madeup0123456789ab", "TOKEN=madeup-key-1", "--password madeup-key-1",
    "https://kim:madeup-key-1@example.com", '"api_key": "madeup-key-1"'];
  test("are masked", () => { for (const words of made) expect(mask(`curl ${words} x`)).not.toContain("madeup"); });
  test("a variable is no secret, and neither are plain words", () => {
    for (const words of ["TOKEN=$TOKEN", "the token of the week", "just build --token-file key"]) expect(mask(words)).toBe(words);
  });
  test("two commands that differ only in a masked key are two questions", () => {
    const ask = (key: string) => readAsk(screen("permission").replaceAll("cat > list.txt", `TOKEN=${key} cat > list.txt`))!;
    expect(ask("madeup-1111").about).toBe(ask("madeup-2222").about);
    expect(ask("madeup-1111").about).toContain("TOKEN=[hidden]");
    expect(sameAsk(ask("madeup-1111"), ask("madeup-2222"))).toBe(false);
    expect(JSON.stringify(ask("madeup-1111"))).not.toContain("madeup-1111");
  });
  test("and colours are taken off first", () => {
    expect(gist("\x1b[32m⏺\x1b[0m Bearer \x1b[1mmadeupmadeup1234\x1b[0m sent").line).toBe("Bearer [hidden] sent");
  });
});

test("a step is said in plain words, in both languages", () => {
  expect(gist("⏺ Edit(pages/front.ts)\n  ⎿  done").line).toBe("Editing front.ts");
  expect(gist("⏺ Bash(just test)\n  ⎿  done", new Date(), "th").line).toBe("กำลังรันคำสั่ง");
  expect(gist("⏺ Three of (them) are left").line).toBe("Three of (them) are left");
});

describe("the states", () => {
  test("have the colours of Oracle Desk", () => {
    expect(stateVars("light")).toMatchObject({ "--state-blocked": "#D9480F", "--state-working": "#E0A12C", "--state-done": "#2C9AA6", "--state-idle": "#CFCECA" });
    expect(stateVars("dark")).toMatchObject({ "--state-blocked": "#FF7A2F", "--state-working": "#E5B454", "--state-done": "#5CC3CE", "--state-idle": "#4A4A4A" });
    expect(stateCSS()).toContain('[data-theme="dark"]{--state-blocked:#FF7A2F');
  });
  test("a word we do not know is no word", () => {
    for (const value of ["toString", "", undefined, 3]) expect(stateOf(value)).toBe("unknown");
    expect(STATES[stateOf("blocked")].th).toBe("รอคุณ");
    const at = new Date(2026, 11, 30, 4, 31).getTime();
    expect([noWord(at), noWord(at, "th"), noWord(null)]).toEqual(["no word since 04:31", "ไม่มีข่าวตั้งแต่ 04:31", "no word"]);
  });
});

const make = (n: number, status: string, more: object = {}): Person =>
  toPeople([{ name: "s", label: "studio/x", windows: [{ index: n, name: `a${n}`, status, agent: "claude", since: n, ...more }] }])[0];

describe("people", () => {
  test("a shell is told apart, a link opens the conversation and nothing else", () => {
    expect([isShell(make(1, "idle")), isShell(make(1, "idle", { agent: "" }))]).toEqual([false, true]);
    expect(deskLink(make(1, "idle", { id: "0f-made-up" }))).toBe("oracle-desk://chat/s%3A0f-made-up");
    for (const id of [undefined, "a/../b", "x?from=y", "a b"]) expect(deskLink(make(1, "idle", { id }))).toBeNull();
  });
  test("are called by their own name, then the space, then the folder", () => {
    const title = (label: string | undefined, window: object) =>
      toPeople([{ name: "s", label, windows: [{ index: 1, name: "", agent: "claude", cwd: "/work/shared-folder", ...window }] }])[0].title;
    expect(title("studio/harbor", { name: "แม่บ้าน" })).toBe("แม่บ้าน");
    for (const name of ["claude", "w1:p5", ""]) expect(title("studio/harbor", { name })).toBe("harbor");
    expect(title("harbor", {})).toBe("harbor");
    expect(title("studio/", {})).toBe("shared-folder");
    expect([title(undefined, {}), title(undefined, { cwd: "" }), title(undefined, { cwd: "", agent: "" })]).toEqual(["shared-folder", "claude", "shell"]);
  });
  test("with one title are told apart by topic, else by a number that does not wander", () => {
    const window = (index: number, topic?: string) => ({ index, name: "claude", agent: "claude", topic });
    const twins = (windows: ReturnType<typeof window>[]) => toPeople([{ name: "s", label: "studio/harbor", windows }])
      .sort((a, b) => a.window - b.window).map(person => person.twin);
    expect(twins([window(1)])).toEqual([null]);
    expect(twins([window(10), window(2), window(1)])).toEqual([null, "2", "3"]);
    expect(twins([window(1, "the cover"), window(2, "the map"), window(3)])).toEqual(["the cover", "the map", "3"]);
    expect(twins([window(1, "the map"), window(2, "the map")])).toEqual([null, "2"]);
    expect(twins([{ ...window(1), agent: "" }, window(2)])).toEqual([null, null]);
  });
  test("a face is the same everywhere, and white letters read on it", () => {
    expect(face({ title: "harbor-oracle" })).toEqual(face({ title: "Harbor" }));
    expect(["harbor-oracle", "read book-cover", "แม่บ้าน", "ครัวหลังบ้าน", "···", "nat"].map(title => face({ title }).letters)).toEqual(["H", "RB", "ม", "ค", "?", "N"]);
    for (let hue = 0; hue < 360; hue++) {
      const [s, l] = face({ title: "x" }).colour.match(/(\d+)%/g)!.map(n => parseInt(n) / 100);
      const part = (n: number) => { const k = (n + hue / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
      expect(1.05 / (.2126 * part(0) + .7152 * part(8) + .0722 * part(4) + .05)).toBeGreaterThan(4.5);
    }
  });
  test("are found by state in both languages", () => {
    for (const words of ["รอคุณ", "waits studio", "blocked"]) expect(matches(make(1, "blocked"), words)).toBe(true);
    expect(matches(make(1, "done"), "เสร็จแล้ว")).toBe(true);
    expect(matches(make(1, "unknown", { agent: "" }), "shell")).toBe(true);
  });
});

describe("the row of those who are at it", () => {
  const row = (r: { shown: Person[] }) => r.shown.map(p => p.window);
  test("the newest at the front, six at most, and the rest is a number", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8].map(n => make(n, n === 2 ? "blocked" : "working"));
    const seen = front([...all, make(9, "idle"), make(10, "working", { agent: "" })], 6);
    expect(row(seen)).toEqual([8, 7, 6, 5, 4, 3]);
    expect([seen.more, seen.moreWaiting]).toEqual([2, 1]);
  });
  test("a newcomer pushes the others back, and who stops stays 20 s", () => {
    const memory = frontMemory(), at = (now: number, held = false) => ({ now, held });
    expect(row(front([make(1, "working"), make(2, "working")], 6, memory, at(0)))).toEqual([2, 1]);
    const next = [make(1, "blocked", { since: 99 }), make(2, "done"), make(3, "working")];
    expect(row(front(next, 6, memory, at(1000)))).toEqual([3, 2, 1]);
    expect(row(front(next, 6, memory, at(20_999)))).toEqual([3, 2, 1]);
    expect(row(front(next, 6, memory, at(21_000)))).toEqual([3, 1]);
    // who begins again within the time never left
    expect(row(front([make(1, "working")], 6, memory, at(22_000)))).toEqual([1]);
  });
  test("nothing moves under the pointer", () => {
    const memory = frontMemory();
    front([make(1, "working"), make(2, "working")], 2, memory, { now: 0 });
    const held = front([make(1, "done"), make(3, "blocked")], 2, memory, { now: 50_000, held: true });
    expect(row(held)).toEqual([2, 1]);
    expect(held.shown[1].status).toBe("done");
    expect(held.moreWaiting).toBe(1);
    expect(row(front([make(3, "blocked")], 2, memory, { now: 50_001 }))).toEqual([3]);
  });
});

describe("an answer", () => {
  const who = make(1, "blocked"), text = screen("permission"), shown = readAsk(text);
  const hands = (now: string, fail?: Error) => {
    const sent: string[] = [];
    return { sent, look: async () => now, press: async (to: string, digit: string) => { if (fail) throw fail; sent.push(`${to} ${digit}`); } };
  };
  test("is one digit after a second look", async () => {
    const h = hands(text);
    expect(await answer(who, shown, "4", h)).toEqual({ sent: true, words: "No" });
    expect(h.sent).toEqual(["s:1 4"]);
  });
  test("is kept back when the question changed, and says what stands there now", async () => {
    const h = hands(text.replaceAll("list.txt", "other.txt"));
    expect(await answer(who, shown, "1", h)).toMatchObject({ sent: false, code: "question_changed", screen: expect.stringContaining("other.txt") });
    expect(h.sent).toEqual([]);
  });
  test("is kept back for boxes, own words, other engines, other computers and no question", async () => {
    const h = hands(screen("boxes"));
    expect(await answer(who, readAsk(screen("boxes")), "1", h)).toMatchObject({ code: "no_such_answer" });
    expect(await answer(who, readAsk(screen("one-answer-own-line")), "4", h)).toMatchObject({ code: "no_such_answer" });
    expect(await answer(who, undefined, "1", h)).toMatchObject({ code: "no_such_answer" });
    expect(await answer(make(1, "blocked", { agent: "codex" }), shown, "1", h)).toMatchObject({ code: "not_from_here" });
    expect(await answer(make(1, "blocked", { readOnly: true }), shown, "1", h)).toMatchObject({ code: "not_from_here" });
    expect(h.sent).toEqual([]);
  });
  test("goes once, however often it is pressed, and a refusal frees the way", async () => {
    const h = hands(text), both = await Promise.all([answer(who, shown, "1", h), answer(who, shown, "2", h)]);
    expect(both[1]).toMatchObject({ code: "already_pressing" });
    expect(h.sent).toEqual(["s:1 1"]);
    expect(await answer(who, shown, "1", hands(text, new Error("line_closed")))).toEqual({ sent: false, code: "line_closed" });
    expect(await answer(who, shown, "1", h)).toMatchObject({ sent: true });
  });
  test("that was refused is explained in both languages", () => {
    expect(says("question_changed", "Harbor")).toBe("Harbor no longer asks that. Nothing was sent.");
    expect(says("question_changed", "Harbor", "th")).toContain("ยังไม่ได้ส่งอะไรไป");
    expect(says("constructor", "Harbor")).toBe("The server did not take it for Harbor.");
    expect([codeOf({ status: 401, code: "x" }), codeOf({ code: "target_blocked" }), codeOf(null)]).toEqual(["key_needed", "target_blocked", ""]);
  });
});

describe("the copy", () => {
  const home = mkdtempSync(join(tmpdir(), "kit-"));
  afterAll(() => rmSync(home, { recursive: true }));
  test("this one is whole: after a change, node kit/check.mjs --lock", () => { expect(wrong()).toEqual([]); });
  test("give.sh gives all of it, and a copy that was edited is found out", () => {
    const to = join(home, "a page", "kit"), run = (...args: string[]) => spawnSync(args[0], args.slice(1), { encoding: "utf8" });
    expect(run(join(kit, "give.sh"), to)).toMatchObject({ status: 0, stdout: expect.stringContaining("The kit is whole.") });
    // node alone can read it too: the Town tests that way
    expect(run("node", "--input-type=module", "-e", `const m = await import(${JSON.stringify(join(to, "answer.ts"))}); console.log(m.says("no_reply", "Kim"))`).stdout).toContain("Kim");
    appendFileSync(join(to, "find.ts"), "// mine\n");
    expect(run("node", join(to, "check.mjs"))).toMatchObject({ status: 1, stdout: "find.ts was changed\n" });
    expect(run(join(kit, "give.sh"), home).status).toBe(1);
  });
});
