import type { ReactNode } from "react";
import { backendOrigin } from "../lib/api";

/** Every way the line to the server can stand. */
export type Link = "connecting" | "live" | "readonly" | "nokey" | "wrongkey" | "down" | "mixed" | "webkit" | "denied";

export const LINK_WORDS: Record<Link, string> = {
  live: "Operator", readonly: "Read only", connecting: "Connecting", nokey: "Needs the key",
  wrongkey: "Wrong key", mixed: "Not reachable", webkit: "Not reachable", denied: "Not allowed", down: "No signal",
};

export function KeyForm({ onKey, again }: { onKey: (key: string) => void; again?: boolean }) {
  return (
    <form className="inline-form" onSubmit={event => {
      event.preventDefault();
      const value = new FormData(event.currentTarget).get("token");
      if (typeof value === "string") onKey(value);
      event.currentTarget.reset();
    }}>
      <input name="token" type="password" autoComplete="off" autoFocus={again}
        placeholder="contents of ~/.maw-herdr-token" aria-label="Key" />
      <button type="submit">Use this key</button>
    </form>
  );
}

export function HostForm({ onHost, autoFocus }: { onHost: (host: string) => void; autoFocus?: boolean }) {
  return (
    <form className="inline-form" onSubmit={event => {
      event.preventDefault();
      const value = new FormData(event.currentTarget).get("host");
      if (typeof value === "string") onHost(value);
    }}>
      <input name="host" defaultValue={autoFocus ? backendOrigin() ?? "" : ""} autoFocus={autoFocus}
        placeholder="https://your-mac.your-tailnet.ts.net" spellCheck={false} autoComplete="off"
        autoCapitalize="off" inputMode="url" aria-label="Address of the server" />
      <button type="submit">Go there</button>
    </form>
  );
}

/** Why there is no board, in one sentence that is true, and what to do. */
export function Trouble({ link, slow, asOf, onKey, onHost }: {
  link: Link;
  /** Connecting for longer than a server takes: the browser may be asking. */
  slow: boolean;
  /** The hour of the last news, when an old board still stands below. */
  asOf: string | null;
  onKey: (key: string) => void;
  onHost: (host: string) => void;
}) {
  const origin = backendOrigin() ?? window.location.origin;
  const say = (tone: "ask" | "bad", title: string, body: ReactNode) => (
    <section className="trouble" data-tone={tone} role={tone === "bad" ? "alert" : "status"}>
      <h2>{title}</h2>{body}
    </section>
  );
  switch (link) {
    case "live": case "readonly": return null;
    case "connecting": return say("ask", `Connecting to ${origin}`, slow
      ? <p>Your browser may be asking whether this page may reach this computer. Look for its question at the top of the window and choose Allow.</p>
      : <p>One moment.</p>);
    case "denied": return say("bad", "Your browser does not let this page reach this computer",
      <p>Open the site settings beside the address, allow access to the local network or to apps on this device, and load the page again.</p>);
    case "nokey": return say("ask", "The server answers. It wants the key",
      <><p>Your agents are there. The key is what stands in the token file of <code>maw herdr serve</code>. It stays in this browser and goes only to {origin}.</p>
        <KeyForm onKey={onKey} /></>);
    case "wrongkey": return say("bad", "The server does not know this key",
      <><p>{origin} answers, but not to this key. Copy the whole line of the token file and try again.</p>
        <KeyForm onKey={onKey} again /></>);
    case "webkit": return say("bad", "Safari does not let this page call http://localhost",
      <><p>That goes for every browser on an iPad or iPhone too, and there <code>localhost</code> would be the tablet itself. What works:</p>
        <ul>
          <li>On the Mac where the agents live: open this page in Chrome.</li>
          <li>In Safari and on the iPad: the https address of that Mac on your tailnet. <code>tailscale serve</code> gives it one, and the server must let that name in.</li>
        </ul>
        <HostForm onHost={onHost} /></>);
    case "mixed": return say("bad", "The browser refuses this address",
      <><p>This page is https and {origin} is plain http, so no request leaves the browser. Give the server an https address, for example with <code>tailscale serve</code>.</p>
        <HostForm onHost={onHost} /></>);
    case "down": return say("bad", asOf ? `No answer since ${asOf}. The board below is old` : `No answer from ${origin}`,
      <p>Bridge keeps trying. If the server is not running, start it with{" "}
        <code>maw herdr serve --token-file ~/.maw-herdr-token --listen 127.0.0.1:3456</code>.
        If it runs, it may not know this page: it lets in what <code>--allow-origin</code> names.</p>);
  }
}
