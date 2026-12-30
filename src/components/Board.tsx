import { useEffect, useLayoutEffect, useRef } from "react";
import { Answers } from "./Answers";
import { FlapText } from "./FlapText";
import { PaneCell } from "./PaneCell";
import type { Gist } from "../lib/gist";
import type { Agent, PaneStatus } from "../lib/api";

const STATUS_LABEL: Record<PaneStatus, string> = {
  working: "WORKING", blocked: "WAITS", idle: "IDLE", done: "DONE", unknown: "SHELL",
};

export interface Row { agent: Agent; gist: Gist; since: string; also: string }

interface BoardProps {
  rows: Row[];
  previews: Record<string, string>;
  /** Whether somebody's question has been read to its beginning. */
  read: (target: string) => boolean;
  /** The target the cursor is on: a person, not a row number. */
  at: string | null;
  busy: Record<string, string>;
  onSelect: (target: string) => void;
  onOpen: (agent: Agent) => void;
  onAnswer: (agent: Agent, digit: string) => void;
  onVisible: (targets: string[]) => void;
}

export function Board({ rows, previews, read, at, busy, onSelect, onOpen, onAnswer, onVisible }: BoardProps) {
  const board = useRef<HTMLUListElement>(null);
  const tops = useRef(new Map<string, number>());
  const order = rows.map(row => row.agent.target).join("\0");
  const items = () => Array.from(board.current?.children ?? []) as HTMLElement[];

  // Rows travel to their new place instead of jumping there.
  useLayoutEffect(() => {
    const now = new Map<string, number>();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const item of items()) {
      const target = item.dataset.target!, was = tops.current.get(target), top = item.offsetTop;
      now.set(target, top);
      if (!still && was !== undefined && Math.abs(was - top) > 1) {
        item.animate([{ transform: `translateY(${was - top}px)` }, { transform: "none" }],
          { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    }
    tops.current = now;
  }, [order]);

  useEffect(() => {
    const seen = new Set<string>();
    let timer: ReturnType<typeof setTimeout>;
    const watch = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const target = (entry.target as HTMLElement).dataset.target!;
        if (entry.isIntersecting) seen.add(target); else seen.delete(target);
      }
      clearTimeout(timer);
      timer = setTimeout(() => onVisible([...seen]), 120);
    });
    for (const item of items()) watch.observe(item);
    return () => { watch.disconnect(); clearTimeout(timer); };
  }, [order, onVisible]);

  // The page follows the cursor, but not when the order changes under it.
  useEffect(() => {
    board.current?.querySelector("[data-cursor]")?.scrollIntoView({ block: "nearest" });
  }, [at]);

  return (
    <ul className="board" ref={board} aria-label="Agents">
      {rows.map(({ agent, gist, since, also }) => {
        const here = agent.target === at;
        return (
          <li key={agent.target} className="row" data-target={agent.target} data-status={agent.status} data-cursor={here || undefined}>
            <PaneCell preview={previews[agent.target]} />
            {/* The folder leads because it is what an operator recognises; its
                button covers the whole row, so a tap anywhere opens it. */}
            <span className="cell-name">
              <button type="button" className="row-open" aria-current={here || undefined}
                onFocus={() => onSelect(agent.target)}
                onClick={() => { onSelect(agent.target); onOpen(agent); }}>
                <FlapText value={agent.title} />
              </button>
              {also && <small>{also}</small>}
            </span>
            {agent.status === "blocked" && gist.about ? (
              <span className="cell-line">
                {/* A long command scrolls in its box; nothing of it is cut away. */}
                <span className="cell-about" tabIndex={0} role="group" aria-label={`What ${agent.title} asks about`}
                  onClick={() => { onSelect(agent.target); onOpen(agent); }}>{gist.about}</span>
                <span>{gist.ask?.question}</span>
              </span>
            ) : (
              <span className="cell-line" title={gist.line || undefined}>{gist.line || agent.topic}</span>
            )}
            <span className="cell-since">{since}</span>
            <span className="cell-status">
              <i className="lamp" aria-hidden="true" />
              <FlapText value={STATUS_LABEL[agent.status]} />
            </span>
            {agent.status === "blocked" && (
              <Answers agent={agent} ask={gist.ask} read={read(agent.target)} busy={busy[agent.target]} onAnswer={digit => onAnswer(agent, digit)} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
