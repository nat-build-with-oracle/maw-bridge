import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { gist, pressable, readAsk, sameAsk, still } from "../kit/screen.ts";

const rule = "─".repeat(100), dashes = "╌".repeat(100);
const box = [rule, "❯ ", rule, "  ⏸ manual mode on · ? for shortcuts"].join("\n");

// As the real Claude Code 2.1.358 draws them (captured from a throwaway pane).
const cover = [rule, "  Ask · Cover", "", "  Which of the three covers shall it be?",
  "  ❯ 1. The blue one", "       Calm, reads well from far away.",
  "    2. The orange one", "       Warm, close to the last book.",
  "    3. The one with the cat", "       Everybody likes the cat.",
  "    4. Type something else", "", "  ↑/↓ to navigate · enter to select · esc to cancel"].join("\n");
const command = (what: string) => [rule, " Bash command", "", ` ${what}`, dashes, ` ${what}`, dashes,
  " Do you want to proceed?", " ❯ 1. Yes", "   2. Yes, and switch to auto mode", "   3. No", "",
  " tab to amend · ctrl+x r to report unwanted prompt · esc to cancel"].join("\n");
const boxes = [rule, "  Ask · Chapters", "", "  Which chapters go into the first print?",
  "  ❯ 1. [✔] The river", "           Finished.", "    2. [ ] The garden", "           Two pictures are missing.",
  "    3. [ ] Type something else", "       Submit", "", "  ↑/↓ to navigate · space to toggle · esc to cancel"].join("\n");

describe("a question", () => {
  test("is read with its answers although each has a line under it", () => {
    const ask = readAsk(cover)!;
    expect(ask.question).toBe("Which of the three covers shall it be?");
    expect(ask.options.map(o => o.n)).toEqual(["1", "2", "3", "4"]);
    expect(ask.whole).toBe(true);
  });
  test("offers no button for an answer that opens a text field", () => {
    expect(pressable(readAsk(cover)!).map(o => o.words)).toEqual(["The blue one", "The orange one", "The one with the cat"]);
  });
  test("about a command shows the command", () => {
    expect(gist(command("mkdir made-up-folder")).line).toBe("Bash command · mkdir made-up-folder · mkdir made-up-folder · Do you want to proceed?");
  });
  test("about another command is another question", () => {
    expect(sameAsk(readAsk(command("ls")), readAsk(command("ls")))).toBe(true);
    expect(sameAsk(readAsk(command("ls")), readAsk(command("rm -r made-up")))).toBe(false);
  });
  test("with boxes to tick is a question, but not one press answers it", () => {
    expect(readAsk(boxes)!.boxes).toBe(true);
    expect(pressable(readAsk(boxes)!)).toEqual([]);
  });
  test("whose first answers are cut off offers nothing", () => {
    const ask = readAsk(cover.split("\n").slice(-7).join("\n"))!;
    expect(ask.whole).toBe(false);
    expect(pressable(ask)).toEqual([]);
  });
  test("in Thai, with an empty line before the answers", () => {
    const ask = readAsk([rule, " ลบไฟล์เก่า 12 ไฟล์ได้ไหมครับ", "", " ❯ 1. ได้", "   2. ไม่ได้", "", " Esc to cancel · Tab to amend"].join("\n"))!;
    expect(ask.question).toBe("ลบไฟล์เก่า 12 ไฟล์ได้ไหมครับ");
    expect(pressable(ask).map(o => o.words)).toEqual(["ได้", "ไม่ได้"]);
  });
  test("is not a numbered list that somebody wrote", () => {
    expect(readAsk(`⏺ Three ways, esc to cancel:\n  1. Walk\n  2. Swim\n\n${box}`)).toBeUndefined();
  });
});

// Real screens of Claude Code 2.1.358. The server streams the last 15 lines, a newer one 30.
const recorded = (name: string) => readFileSync(new URL(`../kit/screens/${name}.txt`, import.meta.url), "utf8").trimEnd();
const last = (text: string, n: number) => text.split("\n").slice(-n).join("\n");

describe("a permission question", () => {
  for (const [name, command, answers] of [
    ["permission", "cat > list.txt <<'EOF' 1. one 2. two EOF", 4],
    ["countdown", "F=$(echo counted); for f in", 2],
    ["countdown-narrow", "F=$(echo counted); for f in", 2],
  ] as const) {
    for (const lines of [15, 30]) {
      test(`${name}, from ${lines} lines: the command is shown and a digit is taken`, () => {
        const screen = recorded(name), preview = last(screen, lines);
        // What Bridge shows: the preview when nothing is missing, else the whole screen.
        const shown = gist(readAsk(preview)!.whole ? preview : screen);
        expect(shown.line).toContain(command);
        expect(shown.line).toEndWith("Do you want to proceed?");
        expect(shown.about).toContain(command);
        expect(pressable(shown.ask!)).toHaveLength(answers);
        // The second look, a moment later: a running clock has moved on.
        expect(sameAsk(shown.ask, readAsk(screen.replace("1:59", "1:07")))).toBe(true);
        expect(sameAsk(shown.ask, readAsk(screen.replaceAll(name === "permission" ? "two" : "counted", "other")))).toBe(false);
      });
    }
    test(`${name}: without its command it offers no button`, () => {
      const ask = readAsk(last(recorded(name), 9))!;
      expect(ask.whole).toBe(false);
      expect(pressable(ask)).toEqual([]);
    });
  }
  test("only the clock is no news", () => {
    const lines = last(recorded("countdown-narrow"), 15);
    expect(still(lines.replace("1:59", "0:07"))).toBe(still(lines));
    expect(still("echo 1:59")).toBe("echo 1:59");
  });
});

describe("what somebody does", () => {
  test("the step, not the mood, and since when", () => {
    expect(gist(`⏺ Making a folder · 19s\n  ⎿  $ mkdir x (8s)\n\n● Garnishing… (1m 20s · ↓ 20 tokens)\n${box}`)).toEqual({ line: "Making a folder", time: "1m" });
  });
  test("a spinner that says something", () => {
    expect(gist(`⏺ Old words.\n\n✻ Editing pages/front.ts… (1h 2m 3s · ↓ 9 tokens)\n${box}`)).toEqual({ line: "Editing pages/front.ts", time: "1h" });
  });
  test("the last words when it is done, wrapped ones too, and how long ago", () => {
    const text = `⏺ All 214 tests pass, and the page is\n  40 KB smaller now.\n\n✻ Cooked for 22s · done 5:46 AM\n\n${box}`;
    expect(gist(text, new Date(2026, 11, 30, 6, 0))).toEqual({ line: "All 214 tests pass, and the page is 40 KB smaller now.", time: "14m" });
  });
  test("nothing", () => { expect(gist(undefined)).toEqual({ line: "" }); });
});
