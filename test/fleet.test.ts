import { describe, expect, test } from "bun:test";
import { isWebKit, toFleet } from "../src/lib/api";
import { inOrder, matches } from "../src/lib/find";

const old = [{ name: "c3R1ZGlv/dzE", source: "local", label: "studio/harbor-oracle", windows: [
  { index: 1, name: "claude", active: true, cwd: "/work/demo-co/harbor-oracle", status: "blocked", agent: "claude" },
  { index: 5, name: "w1:p5", active: false, cwd: "/work/demo-co/harbor-oracle", status: "unknown" }] }];
const newer = [{ name: "bWJh/dzI", source: "http://mba", host: "mba", label: "mba/garden", windows: [
  { index: 2, name: "แม่บ้าน", active: false, status: "working", agent: "claude", topic: "หน้าแรกของเว็บ", since: 1767052800, readOnly: true }] }];

describe("the roster", () => {
  test("of an older server", () => {
    const [agent, shell] = toFleet(old).agents;
    expect(agent).toMatchObject({ title: "harbor-oracle", name: "", team: "studio", host: null, readOnly: false, since: null });
    expect(shell).toMatchObject({ agent: null, name: "" });
  });
  test("without a label", () => {
    expect(toFleet([{ name: "x", windows: [{ index: 0, name: "", active: false }] }]).agents[0]).toMatchObject({ title: "shell", team: null });
  });
  test("of a newer server, with another computer", () => {
    expect(toFleet(newer).agents[0]).toMatchObject({ title: "แม่บ้าน", host: "mba", topic: "หน้าแรกของเว็บ", readOnly: true });
  });
});

describe("finding", () => {
  const [agent] = toFleet(old).agents, [far] = toFleet(newer).agents;
  test("by folder, team and state, in any order", () => {
    for (const words of ["harbor", "studio", "blocked", "waits harbor", "HARBOR studio"]) expect(matches(agent, words)).toBe(true);
    expect(matches(agent, "harbor working")).toBe(false);
  });
  test("by a Thai name, a topic and a computer", () => {
    for (const words of ["แม่บ้าน", "เว็บ mba", "working"]) expect(matches(far, words)).toBe(true);
  });
});

test("who waits stands first, and the newest first among equals", () => {
  const make = (n: number, status: string, since: number) => ({ index: n, name: `a${n}`, active: false, status, agent: "claude", since });
  const { agents } = toFleet([{ name: "s", windows: [make(1, "idle", 9), make(2, "working", 1), make(3, "working", 5), make(4, "blocked", 1), make(5, "done", 1)] }]);
  expect(inOrder(agents, a => a.since ?? undefined).map(a => a.window)).toEqual([4, 3, 2, 5, 1]);
});

test("Safari is told from Chrome, and Chrome on an iPad is Safari inside", () => {
  expect(isWebKit("Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15")).toBe(true);
  expect(isWebKit("Mozilla/5.0 (iPad) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/151.0 Mobile Safari/604.1")).toBe(true);
  expect(isWebKit("Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0 Safari/537.36")).toBe(false);
  expect(isWebKit("Mozilla/5.0 (Macintosh) Gecko/20100101 Firefox/150.0")).toBe(false);
});
