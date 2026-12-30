import { useEffect, useLayoutEffect, useRef } from "react";
import { Answers } from "./Answers";
import { FlapText } from "./FlapText";
import { Face } from "./Face";
import type { Gist } from "../../kit/screen.ts";
import { STATES } from "../../kit/states.ts";
import type { Agent } from "../lib/api";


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
  const board = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<string, { left: number; top: number }>());
  const order = rows.map(row => row.agent.target).join("\0");
  const items = () => Array.from(board.current?.querySelectorAll<HTMLElement>("[data-target]") ?? []);

  // Rows travel to their new place instead of jumping there.
  useLayoutEffect(() => {
    const now = new Map<string, { left: number; top: number }>();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const item of items()) {
      const target = item.dataset.target!, was = places.current.get(target), here = { left: item.offsetLeft, top: item.offsetTop };
      now.set(target, here);
      if (!still && was && Math.abs(was.left - here.left) + Math.abs(was.top - here.top) > 1) {
        item.animate([{ transform: `translate(${was.left - here.left}px, ${was.top - here.top}px)` }, { transform: "none" }],
          { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    }
    places.current = now;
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

  const line = ({ agent, gist, since, also }: Row) => {
      const here = agent.target === at;
      return (
        <li key={agent.target} className="row" data-target={agent.target} data-status={agent.status} data-cursor={here || undefined}>
          <Face agent={agent} preview={previews[agent.target]} onOpen={() => { onSelect(agent.target); onOpen(agent); }} />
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
            <FlapText value={agent.agent ? STATES[agent.status].tag.en.toUpperCase() : "SHELL"} />
          </span>
          {agent.status === "blocked" && (
            <Answers agent={agent} ask={gist.ask} read={read(agent.target)} busy={busy[agent.target]} onAnswer={digit => onAnswer(agent, digit)} />
          )}
        </li>
      );
  };

  // Those who need somebody or are at it stand in columns of their own on a wide
  // page, so that nobody of them hides below those who have finished.
  const atIt = rows.filter(({ agent }) => agent.status === "blocked" || agent.status === "working");
  const others = rows.filter(row => !atIt.includes(row));
  return (
    <div className="boards" ref={board}>
      {atIt.length > 0 && <ul className="board" data-columns={atIt.length > 1 || undefined} aria-label="Waiting and working">{atIt.map(line)}</ul>}
      {others.length > 0 && <ul className="board" data-columns={others.length > 1 || undefined} aria-label="The others">{others.map(line)}</ul>}
    </div>
  );
}
