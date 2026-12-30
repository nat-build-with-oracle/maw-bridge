import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board, type Row } from "./components/Board";
import { Terminal } from "./components/Terminal";
import { FlapText } from "./components/FlapText";
import { HostForm, KeyForm, LINK_WORDS, Trouble, type Link } from "./components/Trouble";
import { IconBolt, IconClose, IconKey, IconLink, IconSend } from "./components/icons";
import {
  ApiError, backendOrigin, capture, clearBackendOrigin, fetchFleet, localNetworkPermission,
  mixedContentBlocked, operatorToken, refusal, send, setBackendOrigin, setOperatorToken, toFleet,
  wake, webkitRefuses, type Agent, type Fleet,
} from "./lib/api";
import { answer as giveAnswer, says } from "../kit/answer.ts";
import { inOrder, matches } from "../kit/find.ts";
import type { RawSession } from "../kit/people.ts";
import { gist, pressable, readAsk, short, still } from "../kit/screen.ts";
import { FleetSocket, type SocketState } from "./lib/socket";

const POLL_MS = 4000;
/** Hidden for so long the page closes its line and only asks who waits, now and then. */
const REST_AFTER_MS = 10_000;
const REST_POLL_MS = 15_000;
const NOBODY: Fleet = { agents: [], sessions: 0 };

type Panel = "none" | "host" | "token" | "help" | "send";

export default function App() {
  const [fleet, setFleet] = useState<Fleet>(NOBODY);
  const [link, setLink] = useState<Link>("connecting");
  const [slow, setSlow] = useState(false);
  const [heard, setHeard] = useState<number | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  /** Whole screens of those whose question is longer than a preview; no text while it is being read. */
  const [screens, setScreens] = useState<Record<string, { of: string; text?: string }>>({});
  const [streaming, setStreaming] = useState<SocketState>("connecting");
  const [resting, setResting] = useState(false);
  const [round, setRound] = useState(0);
  const [detail, setDetail] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState<string | null>(null);
  const [shells, setShells] = useState(false);
  const [free, setFree] = useState(false);
  const [panel, setPanel] = useState<Panel>("none");
  const [writeTo, setWriteTo] = useState<Agent | null>(null);
  const [writing, setWriting] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [visible, setVisible] = useState<string[]>([]);
  /** Which state of whom has been looked at, so that a question herdr calls "done" is found. */
  const [looked, setLooked] = useState<Record<string, string>>({});
  const socketRef = useRef<FleetSocket | null>(null);
  const openRef = useRef<string | null>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const changed = useRef(new Map<string, { status: string; when?: number }>());
  const pressing = useRef(new Set<string>());
  const previewsRef = useRef(previews);
  previewsRef.current = previews;

  const ready = link === "live" || link === "readonly";
  const hasKey = !!operatorToken();

  const news = useCallback((next: Fleet) => {
    // Since when: the server says it, or the page saw the change itself.
    const now = Date.now() / 1000;
    for (const agent of next.agents) {
      const was = changed.current.get(agent.target);
      if (was?.status !== agent.status) changed.current.set(agent.target, { status: agent.status, when: was ? now : undefined });
    }
    setFleet(next);
    setHeard(Date.now());
    setLink(operatorToken() ? "live" : "readonly");
  }, []);

  const flash = useCallback((message: string) => {
    setNotice(message);
    setTimeout(() => setNotice(current => (current === message ? null : current)), 5000);
  }, []);

  // ── The line to the server ────────────────────────────────────────────

  const poll = useCallback(async (signal: AbortSignal) => {
    if (mixedContentBlocked()) { setLink("mixed"); return; }
    try {
      news(await fetchFleet(signal));
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        setFleet(NOBODY);
        setLink(operatorToken() ? "wrongkey" : "nokey");
      } else if (error instanceof ApiError) setLink("down");
      else if (webkitRefuses()) setLink("webkit");
      else setLink(await localNetworkPermission() === "denied" ? "denied" : "down");
    }
  }, [news]);

  const streams = useRef(false);
  streams.current = streaming === "open";

  // One HTTP read first, so the board is filled even where the socket cannot
  // open; then the socket takes over and the poll stops.
  useEffect(() => {
    const controller = new AbortController();
    let asking = false;
    const ask = async () => {
      if (asking || streams.current) return;
      asking = true;
      await poll(controller.signal);
      asking = false;
    };
    void ask();
    const id = setInterval(() => void ask(), resting ? REST_POLL_MS : POLL_MS);
    return () => { controller.abort(); clearInterval(id); };
  }, [poll, round, resting]);

  useEffect(() => {
    if (!ready || resting) return;
    const socket = new FleetSocket({
      onSessions: sessions => news(toFleet(sessions as RawSession[])),
      onPreviews: data => setPreviews(current => ({ ...current, ...data })),
      onCapture: (target, content) => { if (target === openRef.current) setDetail(content); },
      onState: setStreaming,
      onError: () => { /* the one who pressed is told; the rest repairs itself */ },
    });
    socketRef.current = socket;
    void socket.connect();
    return () => { socket.close(); socketRef.current = null; setStreaming("closed"); };
  }, [ready, resting, round, news]);

  useEffect(() => {
    if (link !== "connecting") { setSlow(false); return; }
    const id = setTimeout(() => setSlow(true), 1500);
    return () => clearTimeout(id);
  }, [link, round]);

  // Nobody looks: let the server's computer rest too.
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const look = () => {
      clearTimeout(id);
      if (document.hidden) id = setTimeout(() => setResting(true), REST_AFTER_MS); else setResting(false);
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => { clearTimeout(id); document.removeEventListener("visibilitychange", look); };
  }, []);

  /** Another server or another key: nothing of the old one stays on the page. */
  const startAgain = useCallback(() => {
    setFleet(NOBODY); setPreviews({}); setScreens({}); setLooked({}); setHeard(null);
    setOpen(null); setAt(null); setPanel("none"); setWriteTo(null); setLink("connecting");
    changed.current.clear();
    setRound(n => n + 1);
  }, []);

  const useKey = useCallback((key: string) => { setOperatorToken(key); startAgain(); }, [startAgain]);
  const useHost = useCallback((host: string) => {
    try { if (host.trim()) setBackendOrigin(host); else clearBackendOrigin(); }
    catch { flash("That is not an address."); return; }
    startAgain();
  }, [flash, startAgain]);

  // ── Who stands on the board ───────────────────────────────────────────

  const screenOf = useCallback((target: string) => {
    const preview = previews[target], screen = screens[target];
    return preview !== undefined && screen?.of === still(preview) ? screen.text ?? preview : preview;
  }, [previews, screens]);

  const people = useMemo(() => fleet.agents.map(agent => {
    const words = agent.agent && !agent.readOnly ? gist(screenOf(agent.target)) : { line: "" };
    // The state is the server's word, with one exception from before the kit: an
    // older herdr calls a question with boxes "done". A menu without digits is none.
    const waits = !!words.ask?.options.some(option => option.n) && agent.status !== "working" && agent.status !== "unknown";
    return { agent: waits ? { ...agent, status: "blocked" as const } : agent, gist: words };
  }), [fleet.agents, screenOf]);

  /** Whether all of a screen that is needed has been seen: the preview, or the longer look that is on its way. */
  const read = useCallback((target: string) => {
    const preview = previews[target];
    return preview !== undefined && !(screens[target]?.of === still(preview) && screens[target].text === undefined);
  }, [previews, screens]);

  const rows = useMemo<Row[]>(() => {
    const teams = new Set(fleet.agents.map(agent => agent.team).filter(Boolean)).size;
    const since = (agent: Agent) => agent.since ?? changed.current.get(agent.target)?.when;
    const of = new Map(people.map(person => [person.agent.target, person]));
    const shown = people.map(person => person.agent)
      .filter(agent => (query.trim() || agent.target === at || (agent.agent ? free || agent.status !== "idle" : shells)) && matches(agent, query));
    const side = (agent: Agent) => [agent.twin, agent.folder !== agent.title && agent.folder,
      teams > 1 && agent.team, agent.host !== agent.team && agent.host].filter(Boolean).join(" · ");
    return inOrder(shown, since).map(agent => {
      const words = of.get(agent.target)!.gist, known = since(agent);
      return {
        agent, gist: words,
        since: words.time ?? (known ? short(Date.now() / 1000 - known) : ""),
        also: side(agent),
      };
    });
  }, [people, fleet.agents, query, shells, free, at]);

  const cursor = rows.findIndex(row => row.agent.target === at);
  const selected = cursor >= 0 ? rows[cursor].agent : undefined;
  const opened = people.find(person => person.agent.target === open);
  const counts = useMemo(() => {
    const agents = people.map(person => person.agent).filter(agent => agent.agent);
    return {
      agents: agents.length, shells: people.length - agents.length,
      waiting: agents.filter(agent => agent.status === "blocked").length,
      working: agents.filter(agent => agent.status === "working").length,
      free: agents.filter(agent => agent.status === "idle").length,
    };
  }, [people]);

  useEffect(() => {
    document.title = counts.waiting && ready ? `${counts.waiting} ${counts.waiting === 1 ? "waits" : "wait"} · Bridge` : "Bridge";
  }, [counts.waiting, ready]);

  // ── What is streamed ──────────────────────────────────────────────────

  // The server sends few previews at a time. In sight, whoever has changed and
  // was not looked at yet comes first, so that no row stays empty; then who
  // waits or works; then the rest.
  const wanted = useMemo(() => {
    const seen = new Set(visible);
    const rank = ({ agent }: { agent: Agent }) => {
      const here = seen.has(agent.target), fresh = looked[agent.target] !== agent.status;
      const busyNow = agent.status === "blocked" || agent.status === "working";
      return here && fresh ? 0 : here && busyNow ? 1 : agent.status === "blocked" ? 2
        : fresh && (busyNow || agent.status === "done") ? 3 : here ? 4 : 9;
    };
    return people.filter(person => person.agent.agent && !person.agent.readOnly)
      .map(person => ({ target: person.agent.target, rank: rank(person) }))
      .filter(item => item.rank < 9).sort((a, b) => a.rank - b.rank).slice(0, 30).map(item => item.target);
  }, [people, visible, looked]);
  const wantedKey = wanted.join("\0");

  useEffect(() => {
    if (streaming === "open") socketRef.current?.subscribePreviews(wanted);
  }, [wantedKey, streaming]);

  // A question may be drawn a moment after the agent stops, so a look lasts a while.
  useEffect(() => {
    const seen = people.filter(({ agent }) => wanted.includes(agent.target)
      && previews[agent.target] !== undefined && looked[agent.target] !== agent.status);
    if (!seen.length) return;
    const id = setTimeout(() => setLooked(current => ({
      ...current, ...Object.fromEntries(seen.map(({ agent }) => [agent.target, agent.status])),
    })), 1600);
    return () => clearTimeout(id);
  }, [wantedKey, people.map(p => p.agent.status + (previews[p.agent.target] === undefined)).join()]);

  // A question longer than the preview, or one without its command: read that
  // one screen whole, once. Two commands can end in the same 15 lines, so what
  // was read is thrown away as soon as its owner waits no more.
  useEffect(() => {
    const over: string[] = [];
    for (const { agent, gist: words } of people) {
      const { target } = agent, preview = previews[target];
      if (agent.status !== "blocked") { if (screens[target]) over.push(target); continue; }
      if (agent.readOnly || preview === undefined || words.ask?.whole) continue;
      const of = still(preview);
      if (screens[target]?.of === of) continue;
      const keep = (text?: string) => setScreens(current => (
        // a slow reply about an older question must not cover a newer one
        text !== undefined && current[target]?.of !== of ? current : { ...current, [target]: { of, text } }));
      keep();
      void capture(target).then(keep, () => keep(preview));
    }
    if (over.length) setScreens(current => Object.fromEntries(Object.entries(current).filter(([target]) => !over.includes(target))));
  }, [people, previews, screens]);

  useEffect(() => {
    openRef.current = open;
    setDetail(null);
    if (!open || opened?.agent.readOnly) return;
    if (streaming === "open") { socketRef.current?.select(open); return; }
    // Without the line the pane is asked for instead, so it never "waits" for ever.
    const read = () => void capture(open).then(text => { if (openRef.current === open) setDetail(text); }, () => undefined);
    read();
    const id = setInterval(read, POLL_MS);
    return () => clearInterval(id);
  }, [open, streaming, opened?.agent.readOnly]);

  // ── What the person does ──────────────────────────────────────────────

  const runWake = useCallback(async (agent: Agent) => {
    if (!operatorToken()) { setPanel("token"); return; }
    try { await wake(agent.target); flash(`Woke ${agent.title}.`); }
    catch (error) { flash(refusal(error, agent.title)); }
  }, [flash]);

  const answer = useCallback(async (agent: Agent, digit: string) => {
    if (!operatorToken()) { setPanel("token"); return; }
    const { target, title } = agent;
    const shown = readAsk(screenOf(target) ?? "");
    if (!shown || !pressable(shown).some(o => o.n === digit) || pressing.current.has(target)) return;
    pressing.current.add(target);
    setBusy(current => ({ ...current, [target]: digit }));
    const done = await giveAnswer(agent, shown, digit, {
      look: capture,
      press: (to, key) => socketRef.current?.press(to, key) ?? Promise.reject(new Error("line_closed")),
    });
    if (done.sent) {
      flash(`Answered ${title}: ${done.words}`);
      // The old question stays on the board until the next look; keep its buttons shut.
      await new Promise(resolve => setTimeout(resolve, 2500));
      // The next question may end in the same lines: read that one afresh.
      setScreens(({ [target]: _, ...rest }) => rest);
    } else {
      flash(says(done.code, title));
      // Show what stands there now, or the same refusal would come for ever.
      const { screen } = done, preview = previewsRef.current[target];
      if (screen !== undefined && preview !== undefined) setScreens(current => ({ ...current, [target]: { of: still(preview), text: screen } }));
    }
    pressing.current.delete(target);
    setBusy(({ [target]: _, ...rest }) => rest);
  }, [flash, screenOf]);

  const say = useCallback(async (agent: Agent, text: string): Promise<string | null> => {
    try { await send(agent.target, text); flash(`Sent to ${agent.title}.`); return null; }
    catch (error) { return refusal(error, agent.title); }
  }, [flash]);

  const compose = useCallback((agent: Agent) => {
    if (!operatorToken()) { setPanel("token"); return; }
    // The sheet keeps whom it was opened for, whatever the board does meanwhile.
    setWriteTo(agent); setWriting({ busy: false, error: null }); setPanel("send");
  }, []);

  const openAgent = useCallback((agent: Agent) => { setAt(agent.target); setOpen(agent.target); }, []);

  const move = (step: number) => {
    const next = rows[cursor < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, cursor + step))];
    if (next) setAt(next.agent.target);
  };

  const onKey = useRef<(event: KeyboardEvent) => void>(() => undefined);
  onKey.current = event => {
    const element = event.target instanceof HTMLElement ? event.target : null;
    const filtering = element === filterRef.current;
    const typing = !!element?.closest("input, textarea");
    const command = event.metaKey || event.ctrlKey;
    if (event.isComposing) return;
    if (command && event.key.toLowerCase() === "k") {
      event.preventDefault();
      setPanel("none"); setOpen(null);
      // after the sheet is gone and the board can be reached again
      requestAnimationFrame(() => { filterRef.current?.focus(); filterRef.current?.select(); });
      return;
    }
    if (command && event.key === "Enter") {
      const form = element?.closest("form");
      if (form) { event.preventDefault(); form.requestSubmit(); }
      return;
    }
    if (event.key === "Escape") {
      if (panel !== "none") setPanel("none");
      else if (open) setOpen(null);
      else if (query) setQuery("");
      else if (typing) element?.blur();
      return;
    }
    if (command || event.altKey || panel !== "none" || open) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (typing && !filtering) return;
      event.preventDefault(); move(event.key === "ArrowDown" ? 1 : -1); return;
    }
    if (filtering && event.key === "Enter") {
      event.preventDefault();
      const who = selected ?? rows[0]?.agent;
      if (who) openAgent(who);
      return;
    }
    if (typing) return;
    // A button that has the focus keeps its own Enter.
    if (event.key === "Enter") { if (!element?.closest("button, a") && selected) { event.preventDefault(); openAgent(selected); } return; }
    if (/^[1-9]$/.test(event.key)) { if (selected?.status === "blocked") void answer(selected, event.key); return; }
    const act: Record<string, () => void> = {
      "/": () => filterRef.current?.focus(),
      j: () => move(1), k: () => move(-1),
      g: () => { if (rows[0]) setAt(rows[0].agent.target); },
      G: () => { const end = rows.at(-1); if (end) setAt(end.agent.target); },
      w: () => { if (selected && !selected.readOnly) void runWake(selected); },
      s: () => { if (selected && !selected.readOnly) compose(selected); },
      h: () => setPanel("host"), t: () => setPanel("token"), "?": () => setPanel("help"),
    };
    // Without this the key that opens a field is also typed into it.
    if (act[event.key]) { event.preventDefault(); act[event.key](); }
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const covered = panel !== "none" || !!opened;
  const mayWrite = !!selected && !selected.readOnly;
  // Without news the counts are unknown, not zero.
  const known = (n: number) => (heard ? n : "–");
  const asOf = heard && fleet.agents.length ? new Date(heard).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) : null;

  return (
    <>
      <div className="app" inert={covered} data-old={(!ready && fleet.agents.length > 0) || undefined}>
        <header className="masthead">
          <h1><FlapText value="BRIDGE" className="wordmark" /></h1>

          <dl className="tally">
            <div data-alert={counts.waiting > 0 || undefined}><dt>Waiting</dt><dd>{known(counts.waiting)}</dd></div>
            <div><dt>Working</dt><dd>{known(counts.working)}</dd></div>
            <div><dt>Agents</dt><dd>{known(counts.agents)}</dd></div>
          </dl>

          <div className="link" data-link={link}>
            <i className="lamp" aria-hidden="true" />
            <span className="link-state">{LINK_WORDS[link]}</span>
            <span className="link-host">{backendOrigin() ?? "same origin"}</span>
            {ready && (
              <span className="link-stream" data-stream={streaming}>
                {streaming === "open" ? "streaming" : streaming === "connecting" ? "opening" : "polling"}
              </span>
            )}
          </div>
        </header>

        <div className="controls">
          <input
            ref={filterRef}
            className="filter"
            type="search"
            value={query}
            onChange={event => { setQuery(event.target.value); setAt(null); }}
            placeholder="Find by name, team, state or folder"
            spellCheck={false}
            autoComplete="off"
            aria-label="Find agents"
          />
          <button type="button" onClick={() => setPanel("host")}><IconLink /> Host</button>
          <button type="button" onClick={() => setPanel("token")}><IconKey /> Key</button>
          <button type="button" onClick={() => selected && void runWake(selected)} disabled={!mayWrite}><IconBolt /> Wake</button>
          <button type="button" onClick={() => selected && compose(selected)} disabled={!mayWrite}><IconSend /> Send</button>
        </div>

        <Trouble link={link} slow={slow} asOf={asOf} onKey={useKey} onHost={useHost} />

        {rows.length > 0 && (
          <Board rows={rows} previews={previews} read={read} at={at} busy={busy} onSelect={setAt} onOpen={openAgent}
            onAnswer={(agent, digit) => void answer(agent, digit)} onVisible={setVisible} />
        )}
        {rows.length === 0 && ready && (query.trim() || !fleet.agents.length) && (
          <p className="empty">
            {query.trim() ? `Nobody matches “${query.trim()}”.`
              : "The server answers, and it has no agents right now."}
          </p>
        )}
        {!query.trim() && counts.free + counts.shells > 0 && (
          <div className="folded">
            {counts.free > 0 && (
              <button type="button" className="shells" aria-expanded={free} onClick={() => setFree(!free)}>
                {free ? `Hide the ${counts.free} free` : `${counts.free} free`}
              </button>
            )}
            {counts.shells > 0 && (
              <button type="button" className="shells" aria-expanded={shells} onClick={() => setShells(!shells)}>
                {shells ? "Hide" : "Show"} {counts.shells} {counts.shells === 1 ? "shell" : "shells"}
              </button>
            )}
          </div>
        )}

        <footer className="legend">
          <span><kbd>⌘K</kbd> find</span>
          <span><kbd>j</kbd><kbd>k</kbd> move</span>
          <span><kbd>1</kbd>…<kbd>9</kbd> answer</span>
          <span><kbd>⏎</kbd> terminal</span>
          <span><kbd>s</kbd> send</span>
          <span><kbd>w</kbd> wake</span>
          <span><kbd>?</kbd> keys</span>
          <span className="build" title="build">{__BUILD_ID__}</span>
        </footer>
      </div>

      {opened && (
        <div inert={panel !== "none"}>
          <Terminal
            key={opened.agent.target}
            agent={opened.agent}
            content={detail}
            ask={opened.gist.ask}
            read={read(opened.agent.target)}
            busy={busy[opened.agent.target]}
            hasKey={hasKey}
            onClose={() => setOpen(null)}
            onKey={() => setPanel("token")}
            onWake={() => void runWake(opened.agent)}
            onAnswer={digit => void answer(opened.agent, digit)}
            onSend={async text => {
              const error = await say(opened.agent, text);
              if (error) flash(error);
              return !error;
            }}
          />
        </div>
      )}

      {panel !== "none" && (
        <div className="sheet-scrim" onClick={event => { if (event.target === event.currentTarget) setPanel("none"); }}>
          <section className="sheet" role="dialog" aria-modal="true" aria-label={panel === "token" ? "key" : panel}>
            <button type="button" className="sheet-close" onClick={() => setPanel("none")} aria-label="Close">
              <IconClose />
            </button>

            {panel === "host" && (
              <>
                <h2>Server</h2>
                <p>Where <code>maw herdr serve</code> answers. Leave it empty for the usual one.</p>
                <HostForm onHost={useHost} autoFocus />
              </>
            )}

            {panel === "token" && (
              <>
                <h2>Key</h2>
                <p>
                  What stands in the token file of the server. It stays in this browser and goes
                  only to {backendOrigin() ?? "this page's own server"}. Most servers show nothing
                  without it; one started for a demo lets you look, but not type.
                </p>
                <KeyForm onKey={useKey} again />
                {hasKey && <button type="button" className="forget" onClick={() => useKey("")}>Forget the key</button>}
              </>
            )}

            {panel === "send" && writeTo && (
              <form onSubmit={async event => {
                event.preventDefault();
                const value = new FormData(event.currentTarget).get("text");
                if (typeof value !== "string" || !value.trim() || writing.busy) return;
                setWriting({ busy: true, error: null });
                const error = await say(writeTo, value);
                setWriting({ busy: false, error });
                if (!error) setPanel("none");
              }}>
                <h2>Send to {writeTo.title}</h2>
                <p>It reaches the agent as if you had typed it at its keyboard.</p>
                <textarea name="text" rows={4} autoFocus placeholder={`Message for ${writeTo.title}`} aria-label={`Message for ${writeTo.title}`} />
                {writing.error && <p className="refused" role="alert">{writing.error}</p>}
                <button type="submit" disabled={writing.busy}>{writing.busy ? "Sending" : "Send"} <kbd>⌘⏎</kbd></button>
              </form>
            )}

            {panel === "help" && (
              <div>
                <h2>Keys</h2>
                <dl className="keymap">
                  <div><dt><kbd>⌘K</kbd> <kbd>/</kbd></dt><dd>Find by name, team, state, folder; <kbd>⏎</kbd> opens</dd></div>
                  <div><dt><kbd>j</kbd> <kbd>k</kbd></dt><dd>Move the cursor</dd></div>
                  <div><dt><kbd>g</kbd> <kbd>G</kbd></dt><dd>First and last row</dd></div>
                  <div><dt><kbd>1</kbd> … <kbd>9</kbd></dt><dd>Answer the one under the cursor</dd></div>
                  <div><dt><kbd>⏎</kbd></dt><dd>Open its terminal</dd></div>
                  <div><dt><kbd>s</kbd></dt><dd>Write to it; <kbd>⌘⏎</kbd> sends</dd></div>
                  <div><dt><kbd>w</kbd></dt><dd>Wake it</dd></div>
                  <div><dt><kbd>h</kbd> <kbd>t</kbd></dt><dd>Another server, the key</dd></div>
                  <div><dt><kbd>Esc</kbd></dt><dd>Close, or clear the search</dd></div>
                </dl>
                <p>
                  A link may name a server with <code>?host=</code>. The page asks before it
                  goes there, and the key goes only where it was typed for.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {notice && <p className="notice" role="status">{notice}</p>}
    </>
  );
}
