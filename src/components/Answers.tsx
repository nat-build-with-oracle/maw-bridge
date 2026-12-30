import type { Agent } from "../lib/api";
import { pressable, type Ask } from "../lib/gist";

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

/** Digits were tried with Claude Code only, so only Claude gets them. */
export const canPress = (agent: Agent) => !agent.readOnly && /claude/i.test(agent.agent ?? "");
