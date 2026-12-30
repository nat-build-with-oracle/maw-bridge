import type { Agent } from "../lib/api";
import { canPress, deskLink } from "../../kit/people.ts";
import { pressable, type Ask } from "../../kit/screen.ts";

/** A question's answers as buttons, or the reason why one press cannot answer it. */
export function Answers({ agent, ask, read, busy, onAnswer }: {
  agent: Agent;
  ask: Ask | undefined;
  /** Whether its screen has been read at all yet. */
  read: boolean;
  /** The digit that is on its way. */
  busy: string | undefined;
  onAnswer: (digit: string) => void;
}) {
  const options = ask && canPress(agent) ? pressable(ask) : [];
  if (options.length) {
    return (
      <span className="answers" role="group" aria-label={`Answers for ${agent.title}`}>
        {options.map(option => (
          <button key={option.n} type="button" disabled={!!busy} data-busy={busy === option.n || undefined}
            onClick={() => onAnswer(option.n)}>
            <kbd>{option.n}</kbd> <span>{option.words}</span>
          </button>
        ))}
      </span>
    );
  }
  const desk = agent.readOnly ? deskLink(agent) : null;
  if (desk) return <span className="answers"><DeskButton link={desk} agent={agent} /></span>;
  return (
    <span className="answers answers-none">
      {agent.readOnly ? `Answer it on ${agent.host ?? "its own computer"}.`
        : !read ? "Reading its question…"
          : ask?.boxes ? "Several answers to tick. Answer it in its own window."
            : !canPress(agent) ? `Answer it in its own window: digits were only tried with Claude Code, not with ${agent.agent}.`
              : ask && !ask.whole ? "Its question is longer than its screen. Answer it in its own window."
                : "Answer it in its own window."}
    </span>
  );
}

/** Oracle Desk knows all computers: it brings that very chat to the front. */
export function DeskButton({ link, agent }: { link: string; agent: Agent }) {
  return <a className="desk" href={link} aria-label={`Open ${agent.title} in Oracle Desk`}>Open in Oracle Desk</a>;
}
