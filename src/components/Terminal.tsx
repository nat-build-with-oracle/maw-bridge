import { useEffect, useRef, useState } from "react";
import { deskLink } from "../../kit/people.ts";
import { Answers, DeskButton } from "./Answers";
import { IconBolt, IconClose } from "./icons";
import type { Agent } from "../lib/api";
import type { Ask } from "../../kit/screen.ts";

/**
 * The full pane, streaming. The board's cells carry the shape; this carries
 * whatever the server sends for the selected target (80 lines) and keeps
 * itself pinned to the bottom the way a terminal does, unless the reader has
 * scrolled up to look at something.
 */
export function Terminal({ agent, content, ask, read, busy, hasKey, onClose, onSend, onAnswer, onWake, onKey }: {
  agent: Agent;
  content: string | null;
  ask: Ask | undefined;
  read: boolean;
  busy: string | undefined;
  hasKey: boolean;
  onClose: () => void;
  /** Says whether the server took it; only then the field is emptied. */
  onSend: (text: string) => Promise<boolean>;
  onAnswer: (digit: string) => void;
  onWake: () => void;
  onKey: () => void;
}) {
  const scroller = useRef<HTMLPreElement>(null);
  const pinned = useRef(true);
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const waits = agent.status === "blocked";
  const desk = deskLink(agent);

  // On a tablet the keyboard would come up and cover the words.
  useEffect(() => {
    if (matchMedia("(pointer: fine)").matches && input.current) input.current.focus();
    else scroller.current?.focus();
  }, []);

  useEffect(() => {
    const node = scroller.current;
    if (node && pinned.current) node.scrollTop = node.scrollHeight;
  }, [content, waits]);

  return (
    <div className="terminal-scrim" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="terminal" role="dialog" aria-modal="true" aria-label={`Terminal of ${agent.title}`}>
        <header className="terminal-head">
          <span className="terminal-title">{agent.title}</span>
          <span className="terminal-meta terminal-path">
            {[agent.host, agent.agent ?? "no engine", agent.cwd].filter(Boolean).join(" · ")}
          </span>
          <span className="terminal-status" data-status={agent.status}>
            <i className="lamp" aria-hidden="true" />
            {waits ? "waits" : agent.status}
          </span>
          <button type="button" className="terminal-close" onClick={onClose} aria-label="Close terminal">
            <IconClose />
          </button>
        </header>

        <pre
          className="terminal-body"
          ref={scroller}
          tabIndex={0}
          onScroll={event => {
            const node = event.currentTarget;
            pinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < 24;
          }}
        >
          {agent.readOnly
            ? `${agent.title} lives on ${agent.host ?? "another computer"}. This page can show it, not read it.${agent.topic ? `\n\n${agent.topic}` : ""}`
            : content ?? "waiting for output…"}
        </pre>

        {agent.readOnly ? desk && (
          <div className="terminal-compose"><span className="answers"><DeskButton link={desk} agent={agent} /></span></div>
        ) : !hasKey ? (
          <div className="terminal-compose">
            <p>You can look. To type, this page needs the key.</p>
            <button type="button" onClick={onKey}>Enter the key</button>
          </div>
        ) : waits ? (
          <div className="terminal-compose">
            <Answers agent={agent} ask={ask} read={read} busy={busy} onAnswer={onAnswer} />
          </div>
        ) : (
          <form
            className="terminal-compose"
            onSubmit={async event => {
              event.preventDefault();
              const field = input.current;
              if (!field?.value.trim() || sending) return;
              const words = field.value;
              setSending(true);
              const taken = await onSend(words);
              setSending(false);
              // whoever typed on meanwhile keeps the new words
              if (taken && field.value === words) field.value = "";
            }}
          >
            <input
              ref={input}
              name="text"
              placeholder={`Type to ${agent.title}`}
              autoComplete="off"
              spellCheck={false}
              aria-label={`Message to ${agent.title}`}
            />
            <button type="submit" disabled={sending}>{sending ? "Sending" : "Send"}</button>
            <button type="button" className="quiet" onClick={onWake}><IconBolt /> Wake</button>
          </form>
        )}
      </section>
    </div>
  );
}
