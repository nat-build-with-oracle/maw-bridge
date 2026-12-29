// Live pane streaming, the same socket god.buildwithoracle.com uses.
//
// Polling /api/capture on a timer shows a board that is always a little bit
// wrong. The socket pushes: the roster on connect, a 15-line preview for every
// subscribed row, and 80 lines for whichever pane is selected.
//
// Handshake, from the server's own rules:
//   token present → POST /api/auth/ws-ticket, then open with
//                   ["maw.ws.v1", "<single-use ticket>"]
//   no token      → open with no protocols at all. A tokenless demo server
//                   accepts that read-only; a token-guarded one closes it,
//                   which is the correct answer to "no credential".

import { addressSpace, backendOrigin, operatorToken, socketURL } from "./api";

export const WS_PROTOCOL = "maw.ws.v1";

/** The errors that answer a press; all others are about streaming. */
const REFUSALS = new Set(["send_failed", "target_blocked", "target_not_found", "target_changed",
  "operator_token_required_for_writes", "target_and_text_required"]);

export type SocketState = "connecting" | "open" | "closed";

export interface SocketEvents {
  onSessions: (sessions: unknown[]) => void;
  onPreviews: (data: Record<string, string>) => void;
  onCapture: (target: string, content: string) => void;
  onState: (state: SocketState, detail?: string) => void;
  onError: (reason: string) => void;
}

async function fetchTicket(): Promise<string | null> {
  const token = operatorToken();
  if (!token) return null;
  const base = backendOrigin() ?? window.location.origin;
  try {
    const space = addressSpace();
    const init: RequestInit & { targetAddressSpace?: "loopback" | "local" } = {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ path: "/ws" }),
    };
    if (space) init.targetAddressSpace = space;
    const response = await fetch(new URL("/api/auth/ws-ticket", base), init);
    if (!response.ok) return null;
    const value = await response.json() as { protocol?: string; ticket?: string };
    if (value.protocol !== WS_PROTOCOL || typeof value.ticket !== "string") return null;
    return /^mwt1_[0-9a-f]{64}$/.test(value.ticket) ? value.ticket : null;
  } catch { return null; }
}

export class FleetSocket {
  private ws: WebSocket | null = null;
  private closed = false;
  private attempt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private previewTargets: string[] = [];
  private selected = "";
  private room = 30;
  private subscribed: string | null = null;
  /** Presses the server has not answered yet. It answers them in order. */
  private pending: { settle: (reason?: string) => void }[] = [];

  constructor(private readonly events: SocketEvents) {}

  async connect(): Promise<void> {
    if (this.closed) return;
    this.events.onState("connecting");
    const ticket = await fetchTicket();
    if (this.closed) return;

    // An empty protocol list is meaningful here, not an omission: it is how the
    // server recognises an unauthenticated reader.
    const socket = ticket
      ? new WebSocket(socketURL("/ws"), [WS_PROTOCOL, ticket])
      : new WebSocket(socketURL("/ws"));
    this.ws = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this.subscribed = null;
      this.events.onState("open");
      // Re-assert what we were watching; a reconnect must not silently
      // downgrade the board to a roster with no live output.
      if (this.previewTargets.length) this.subscribePreviews(this.previewTargets);
      if (this.selected) this.select(this.selected);
    };

    socket.onmessage = (event) => {
      let message: { type?: string; [key: string]: unknown };
      try { message = JSON.parse(String(event.data)); } catch { return; }
      switch (message.type) {
        case "sessions":
          if (Array.isArray(message.sessions)) this.events.onSessions(message.sessions);
          return;
        case "previews":
          if (message.data && typeof message.data === "object") {
            this.events.onPreviews(message.data as Record<string, string>);
          }
          return;
        case "capture":
          if (typeof message.target === "string" && typeof message.content === "string") {
            this.events.onCapture(message.target, message.content);
          }
          return;
        case "error":
          if (typeof message.error !== "string") return;
          if (message.error === "too_many_previews" && this.room > 16) {
            this.room = 16;
            this.subscribed = null;
            this.subscribePreviews(this.previewTargets);
            return;
          }
          if (REFUSALS.has(message.error)) this.pending.shift()?.settle(message.error);
          this.events.onError(message.error);
          return;
        case "sent":
          this.pending.shift()?.settle();
          return;
        default:
          return;
      }
    };

    socket.onclose = (event) => {
      for (const press of this.pending.splice(0)) press.settle("no_reply");
      if (this.closed) return;
      this.events.onState("closed", event.code === 1006 ? "refused" : String(event.code));
      // Exponential backoff with a 15s ceiling: a laptop that sleeps through a
      // demo window should not hammer a server that is never coming back.
      this.attempt += 1;
      const delay = Math.min(1000 * 2 ** (this.attempt - 1), 15000);
      this.timer = setTimeout(() => { void this.connect(); }, delay);
    };

    socket.onerror = () => { /* onclose always follows; it owns the retry */ };
  }

  private send(payload: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(payload));
  }

  /** The 80-line pane under the cursor. */
  select(target: string): void {
    this.selected = target;
    if (target) this.send({ type: "select", target });
  }

  /** 15-line previews. A newer server takes 30 rows, an older one 16 and says so. */
  subscribePreviews(targets: string[]): void {
    this.previewTargets = targets;
    const now = targets.slice(0, this.room);
    // The same people in another order are no news, and asking again costs a read of each.
    const key = [...now].sort().join("\0");
    if (key === this.subscribed) return;
    this.subscribed = key;
    this.send({ type: "subscribe-previews", targets: now });
  }

  /**
   * One key into the pane, without Enter: that is how a question is answered.
   * POST /api/send refuses an agent that waits, rightly, because a sentence
   * typed into a question picks answers at random.
   */
  press(target: string, digit: string): Promise<void> {
    if (!/^\d$/.test(digit)) return Promise.reject(new Error("not a digit"));
    if (this.ws?.readyState !== WebSocket.OPEN) return Promise.reject(new Error("line_closed"));
    return new Promise((resolve, reject) => {
      // After a silence it is unknown which press the next word is about, so the
      // slot stays in the queue and only the person stops waiting.
      const timer = setTimeout(() => reject(new Error("no_reply")), 8000);
      this.pending.push({ settle: reason => {
        clearTimeout(timer);
        if (reason) reject(new Error(reason)); else resolve();
      } });
      this.send({ type: "send", target, text: digit });
    });
  }

  close(): void {
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    this.ws?.close();
    this.ws = null;
    for (const press of this.pending.splice(0)) press.settle("no_reply");
  }
}
