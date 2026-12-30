import { useEffect, useLayoutEffect, useRef } from "react";
import { Answers } from "./Answers";
import { FlapText } from "./FlapText";
import { Face } from "./Face";
import type { Gist } from "../../kit/screen.ts";
import { STATES } from "../../kit/states.ts";
import type { Agent } from "../lib/api";
import { L, lang } from "../lib/words";


export interface Row { agent: Agent; gist: Gist; since: string; also: string }

interface BoardProps {
  rows: Row[];
  previews: Record<string, string>;
  /** Whether somebody's question has been read to its beginning. */
  read: (target: string) => boolean;
  /** Who has begun to wait while somebody looked, and when: their letters turn. */
  arrived: Record<string, number>;
  /** For a screen across the room: only who waits or works, as large as fits. */
  stage: boolean;
  /** The target the cursor is on: a person, not a row number. */
  at: string | null;
  busy: Record<string, string>;
  onSelect: (target: string) => void;
  onOpen: (agent: Agent) => void;
  onAnswer: (agent: Agent, digit: string) => void;
  onVisible: (targets: string[]) => void;
}

/** How large the letters may stand across the room, in per cent. */
const SIZES = [70, 80, 90, 100, 110, 120, 130, 140, 150, 160];

export function Board({ rows, previews, read, arrived, stage, at, busy, onSelect, onOpen, onAnswer, onVisible }: BoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const size = useRef(SIZES.indexOf(100));
  const places = useRef(new Map<string, { left: number; top: number }>());
  const order = rows.map(row => row.agent.target).join("\0");
  const items = () => Array.from(board.current?.querySelectorAll<HTMLElement>("[data-target]") ?? []);

  // As large as the screen allows, and small enough that nobody is left out.
  const room = rows.map(row => `${row.agent.target} ${row.agent.status} ${row.gist.about ?? row.gist.ask?.question ?? ""}`).join("\0");
  useLayoutEffect(() => {
    const node = board.current, root = document.documentElement;
    if (!node || !stage) return;
    // Everything on the page is measured in rem, so the root's letters carry it all.
    // The observer speaks when a size has truly been laid out; asked right after a
    // change, a busy browser still tells the old height.
    let tooLarge = SIZES.length, frame = 0, settled: ReturnType<typeof setTimeout>;
    const apply = () => {
      root.style.fontSize = `${SIZES[size.current]}%`;
      root.style.setProperty("--large", String(SIZES[size.current]));
    };
    const look = () => {
      const row = node.querySelector(".row:last-child") ?? node, at = size.current;
      if (getComputedStyle(row).getPropertyValue("--large").trim() !== String(SIZES[at])) return;
      const limit = innerHeight - 8, bottom = node.getBoundingClientRect().bottom + scrollY;
      if (bottom > limit) { tooLarge = at; size.current = Math.max(0, at - 1); }
      // a larger letter needs more width too, so the height grows with its square
      else if (at + 1 < tooLarge && bottom * (SIZES[at + 1] / SIZES[at]) ** 2 <= limit) size.current = at + 1;
      if (size.current !== at) { cancelAnimationFrame(frame); frame = requestAnimationFrame(apply); }
    };
    // What was read while the page still changed may have been too tall: once it
    // has come to rest, one more look without that memory.
    const anew = () => { tooLarge = SIZES.length; look(); };
    const again = () => { clearTimeout(settled); settled = setTimeout(anew, 500); anew(); };
    const observer = new ResizeObserver(look);
    apply();
    settled = setTimeout(anew, 500);
    observer.observe(node);
    window.addEventListener("resize", again);
    return () => { clearTimeout(settled); cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", again); };
  }, [room, stage]);
  useEffect(() => { if (stage) return () => { document.documentElement.style.fontSize = ""; }; }, [stage]);

  // Rows travel to their new place instead of jumping there.
  useLayoutEffect(() => {
    const now = new Map<string, { left: number; top: number }>();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const item of items()) {
      const target = item.dataset.target!, was = places.current.get(target), here = { left: item.offsetLeft, top: item.offsetTop };
      now.set(target, here);
      if (!still && was && Math.abs(was.left - here.left) + Math.abs(was.top - here.top) > 1) {
        item.animate([{ transform: `translate(${was.left - here.left}px, ${was.top - here.top}px)` }, { transform: "none" }],
          { duration: item.dataset.arrived === undefined ? 420 : 900, easing: "cubic-bezier(.2,.8,.2,1)" });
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
        <li key={agent.target} className="row" data-target={agent.target} data-status={agent.status} data-cursor={here || undefined} data-arrived={arrived[agent.target] ? "" : undefined}>
          <Face agent={agent} preview={previews[agent.target]} onOpen={() => { onSelect(agent.target); onOpen(agent); }} />
          {/* The folder leads because it is what an operator recognises; its
              button covers the whole row, so a tap anywhere opens it. */}
          <span className="cell-name">
            <button type="button" className="row-open" aria-current={here || undefined}
              onFocus={() => onSelect(agent.target)}
              onClick={() => { onSelect(agent.target); onOpen(agent); }}>
              <FlapText value={agent.title} turn={arrived[agent.target]} />
            </button>
            {also && <small>{also}</small>}
          </span>
          {agent.status === "blocked" && gist.about ? (
            <span className="cell-line">
              {/* A long command scrolls in its box; nothing of it is cut away. */}
              <span className="cell-about" tabIndex={0} role="group" aria-label={L(`What ${agent.title} asks about`, `สิ่งที่ ${agent.title} ถามถึง`)}
                onClick={() => { onSelect(agent.target); onOpen(agent); }}>{gist.about}</span>
              <span>{gist.ask?.question}</span>
            </span>
          ) : (
            <span className="cell-line" title={gist.line || undefined}>{gist.line || agent.topic}</span>
          )}
          <span className="cell-since">{since}</span>
          <span className="cell-status">
            <i className="lamp" aria-hidden="true" />
            <FlapText value={agent.agent ? STATES[agent.status].tag[lang()] : "shell"} />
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
      {atIt.length > 0 && <ul className="board" data-columns={atIt.length > 1 || undefined} aria-label={L("Waiting and working", "รอและทำงานอยู่")}>{atIt.map(line)}</ul>}
      {!stage && others.length > 0 && <ul className="board" data-columns={others.length > 1 || undefined} aria-label={L("The others", "คนอื่น ๆ")}>{others.map(line)}</ul>}
    </div>
  );
}
