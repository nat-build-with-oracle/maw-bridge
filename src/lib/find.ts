// Whom the words in the search field mean, and in which order the board stands.
import type { Agent, PaneStatus } from "./api";

const ORDER: Record<PaneStatus, number> = { blocked: 0, working: 1, done: 2, idle: 3, unknown: 4 };

const STATE_WORDS: Record<PaneStatus, string> = {
  blocked: "blocked waits waiting รอ",
  working: "working busy ทำงาน",
  done: "done finished เสร็จ",
  idle: "idle free ว่าง",
  unknown: "shell",
};

const plain = (words: string) => words.normalize("NFC").toLowerCase();

/** Every word must stand somewhere: in the folder, name, team, computer, engine or state. */
export function matches(agent: Agent, query: string): boolean {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const hay = plain([agent.folder, agent.name, agent.label, agent.team, agent.host, agent.agent,
    agent.topic, STATE_WORDS[agent.status]].filter(Boolean).join(" "));
  return words.every(word => hay.includes(word));
}

/** Who waits first; within a state the newest change first, then by name so nobody jumps about. */
export function inOrder(agents: Agent[], since: (agent: Agent) => number | undefined): Agent[] {
  return [...agents].sort((a, b) =>
    ORDER[a.status] - ORDER[b.status]
    || (since(b) ?? 0) - (since(a) ?? 0)
    || a.title.localeCompare(b.title)
    || a.target.localeCompare(b.target));
}
