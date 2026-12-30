// Which server this page talks to, and who gets the key:
//
//   nothing chosen      → the server of this very computer on the public page, else the page's own origin
//   ?host=…  in a link  → a link may name a server; the person is asked before the page goes there
//   the key             → belongs to the one server it was typed for, and goes to no other
//
// Everything below talks to `maw herdr serve`: /api/sessions, /api/agents,
// /api/capture, /api/send, /api/wake, and the /ws socket.

import { codeOf, says } from "../../kit/answer.ts";
import { lang } from "./words";
import { toPeople, type Person, type RawSession } from "../../kit/people.ts";

const STORAGE_KEY = "maw-host";
const TOKEN_KEY = "maw-token";
/** the server the key was typed for */
const TOKEN_HOST_KEY = "maw-token-host";
/** where "maw herdr serve" stands on one's own computer */
const HOME = "http://localhost:3456";

export type Agent = Person;

export interface Fleet {
  agents: Agent[];
  sessions: number;
}

const win = () => (typeof window === "undefined" ? null : window);
const store = () => {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
};

/** A key from before it was tied to a server belongs to the one that is chosen now, not to one that a link names later. */
function tieKey(): void {
  const all = store();
  if (all?.getItem(TOKEN_KEY) && !all.getItem(TOKEN_HOST_KEY)) all.setItem(TOKEN_HOST_KEY, httpBase());
}

/** A link names a server in ?host=. Naming is not choosing: the person is asked, and then it is taken off the address. */
function adoptHostParam(): void {
  const location = win()?.location;
  if (!location) return;
  const params = new URLSearchParams(location.search);
  const host = params.get("host");
  if (host === null) return;
  if (host.trim() === "") store()?.removeItem(STORAGE_KEY);
  else {
    try {
      const origin = normalizeOrigin(host);
      const asked = `A link asks this page to connect to\n\n${origin}\n\nConnect only to a computer of your own.\nต่อเฉพาะเครื่องของคุณเอง`;
      if (origin === httpBase() || win()?.confirm(asked)) store()?.setItem(STORAGE_KEY, origin);
    } catch { /* unparseable ?host= is ignored */ }
  }
  params.delete("host");
  const query = params.toString();
  win()?.history.replaceState({}, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
}

export function normalizeOrigin(input: string): string {
  const trimmed = input.trim();
  // A bare host:port is the common thing to paste, and new URL() rejects it.
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return new URL(withScheme).origin;
}

export function backendOrigin(): string | null {
  const isPublic = win()?.location.hostname.endsWith(".buildwithoracle.com");
  return store()?.getItem(STORAGE_KEY) ?? (isPublic ? HOME : null);
}

export function setBackendOrigin(input: string): void {
  store()?.setItem(STORAGE_KEY, normalizeOrigin(input));
}

export function clearBackendOrigin(): void {
  store()?.removeItem(STORAGE_KEY);
}

/** the key for the server that is chosen now; nothing when it was typed for another one */
export function operatorToken(): string | null {
  return store()?.getItem(TOKEN_HOST_KEY) === httpBase() ? store()?.getItem(TOKEN_KEY) ?? null : null;
}

export function setOperatorToken(token: string): void {
  if (token.trim()) { store()?.setItem(TOKEN_KEY, token.trim()); store()?.setItem(TOKEN_HOST_KEY, httpBase()); }
  else { store()?.removeItem(TOKEN_KEY); store()?.removeItem(TOKEN_HOST_KEY); }
}

function httpBase(): string {
  return backendOrigin() ?? win()?.location.origin ?? HOME;
}

tieKey();
adoptHostParam();

export function socketURL(path: string): string {
  const url = new URL(path, httpBase());
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

/**
 * A page served over HTTPS cannot reach an http:// LAN backend. Saying so is
 * the whole fix, because no retry will ever succeed and the browser's own
 * console message does not reach the operator.
 */
export function mixedContentBlocked(): boolean {
  const origin = backendOrigin();
  if (!origin || win()?.location.protocol !== "https:") return false;
  const url = new URL(origin);
  if (url.protocol !== "http:") return false;
  const host = url.hostname.toLowerCase();
  const loopback = host === "localhost" || host === "::1" || host === "[::1]"
    || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
  return !loopback;
}

/** Safari, and every browser on an iPad or iPhone. */
export function isWebKit(agent = win()?.navigator.userAgent ?? ""): boolean {
  return /AppleWebKit\//.test(agent) && !/(Chrome|Chromium|Edg)\//.test(agent);
}

/**
 * WebKit counts http://localhost as mixed content on an https page and refuses
 * it. Chrome and Firefox let it through. The page still tries, so that it works
 * by itself the day Safari changes its mind; this only explains a failure.
 */
export function webkitRefuses(): boolean {
  return isWebKit() && win()?.location.protocol === "https:" && httpBase().startsWith("http:");
}

/** Whether the browser itself has said no, or still asks, about reaching this computer. */
export async function localNetworkPermission(): Promise<PermissionState | null> {
  if (!addressSpace()) return null;
  for (const name of ["loopback-network", "local-network-access"]) {
    try { return (await navigator.permissions.query({ name: name as PermissionName })).state; }
    catch { /* this browser has no such permission */ }
  }
  return null;
}

/**
 * Chrome's Private Network Access blocks a public HTTPS page from reaching a
 * private or loopback address unless the request opts in. Without this the
 * fetch is refused in the browser and never reaches the server at all — which
 * looks exactly like a backend that is down, except nothing appears in its
 * access log. god sets the same field; dropping it is why this looked offline
 * against a server that was answering.
 */
export function addressSpace(): "loopback" | "local" | undefined {
  const origin = backendOrigin();
  if (!origin) return undefined;
  const host = new URL(origin).hostname.toLowerCase();
  if (host === "localhost" || host === "[::1]" || host === "::1"
    || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return "loopback";
  if (host.endsWith(".local") || /^10\./.test(host) || /^192\.168\./.test(host)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return "local";
  return undefined;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code = "") { super(message); }
}

/** A refusal in words the person can act on. */
export const refusal = (error: unknown, who: string): string => says(codeOf(error), who, lang());

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = operatorToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const space = addressSpace();
  const request: RequestInit & { targetAddressSpace?: "loopback" | "local" } = { ...init, headers };
  if (space) request.targetAddressSpace = space;
  const response = await fetch(new URL(path, httpBase()), request);
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: unknown } | null;
    throw new ApiError(
      response.status === 401 ? "operator token required" : `${path} failed`,
      response.status,
      typeof body?.error === "string" ? body.error : "",
    );
  }
  return response.json() as Promise<T>;
}

/** Shared by the HTTP fetch and the socket, so both produce identical agents. */
export const toFleet = (sessions: RawSession[]): Fleet => ({ agents: toPeople(sessions), sessions: sessions.length });

export async function fetchFleet(signal?: AbortSignal): Promise<Fleet> {
  return toFleet(await call<RawSession[]>("/api/sessions", { signal }));
}

export async function capture(target: string, signal?: AbortSignal): Promise<string> {
  const data = await call<{ content?: string; output?: string; text?: string }>(
    `/api/capture?target=${encodeURIComponent(target)}`, { signal });
  return data.content ?? data.output ?? data.text ?? "";
}

export async function send(target: string, text: string): Promise<void> {
  await call("/api/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target, text }),
  });
}

export async function wake(target: string): Promise<void> {
  await call("/api/wake", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target }),
  });
}
