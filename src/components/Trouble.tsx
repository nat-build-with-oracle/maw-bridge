import type { ReactNode } from "react";
import { backendOrigin } from "../lib/api";
import { L } from "../lib/words";

/** Every way the line to the server can stand. */
export type Link = "connecting" | "live" | "readonly" | "nokey" | "wrongkey" | "down" | "mixed" | "webkit" | "denied";

export const linkWords = (link: Link): string => ({
  live: L("Operator", "ดูและพิมพ์ได้"), readonly: L("Read only", "ดูได้อย่างเดียว"), connecting: L("Connecting", "กำลังต่อ"),
  nokey: L("Needs the key", "ต้องใส่กุญแจ"), wrongkey: L("Wrong key", "กุญแจไม่ถูก"), mixed: L("Not reachable", "ไปไม่ถึง"),
  webkit: L("Not reachable", "ไปไม่ถึง"), denied: L("Not allowed", "ไม่ได้รับอนุญาต"), down: L("No signal", "ไม่มีสัญญาณ"),
})[link];

export function KeyForm({ onKey, again }: { onKey: (key: string) => void; again?: boolean }) {
  return (
    <form className="inline-form" onSubmit={event => {
      event.preventDefault();
      const value = new FormData(event.currentTarget).get("token");
      if (typeof value === "string") onKey(value);
      event.currentTarget.reset();
    }}>
      <input name="token" type="password" autoComplete="off" autoFocus={again}
        placeholder={L("contents of ~/.maw-herdr-token", "ข้อความใน ~/.maw-herdr-token")} aria-label={L("Key", "กุญแจ")} />
      <button type="submit">{L("Use this key", "ใช้กุญแจนี้")}</button>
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
        autoCapitalize="off" inputMode="url" aria-label={L("Address of the server", "ที่อยู่ของเซิร์ฟเวอร์")} />
      <button type="submit">{L("Go there", "ไปที่นั่น")}</button>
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
    case "connecting": return say("ask", L(`Connecting to ${origin}`, `กำลังต่อไปที่ ${origin}`), slow
      ? <p>{L("Your browser may be asking whether this page may reach this computer. Look for its question at the top of the window and choose Allow.", "เบราว์เซอร์อาจกำลังถามว่าให้หน้านี้ต่อมาที่เครื่องนี้ได้ไหม มองหาคำถามที่ขอบบนของหน้าต่าง แล้วกดอนุญาต")}</p>
      : <p>{L("One moment.", "รอสักครู่")}</p>);
    case "denied": return say("bad", L("Your browser does not let this page reach this computer", "เบราว์เซอร์ไม่ให้หน้านี้ต่อมาที่เครื่องนี้"),
      <p>{L("Open the site settings beside the address, allow access to the local network or to apps on this device, and load the page again.", "เปิดการตั้งค่าเว็บไซต์ข้างช่องที่อยู่ อนุญาตให้เข้าถึงเครือข่ายในบ้านหรือแอปในเครื่องนี้ แล้วโหลดหน้าใหม่")}</p>);
    case "nokey": return say("ask", L("The server answers. It wants the key", "เซิร์ฟเวอร์ตอบแล้ว แต่ต้องใส่กุญแจ"),
      <><p>{L("Your agents are there. The key is what stands in the token file of", "เอเจนต์อยู่ที่นั่นแล้ว กุญแจคือข้อความในไฟล์โทเคนของ")} <code>maw herdr serve</code>{L(". It stays in this browser and goes only to", " เก็บไว้ในเบราว์เซอร์นี้ และส่งไปที่เดียวคือ")} {origin}</p>
        <KeyForm onKey={onKey} /></>);
    case "wrongkey": return say("bad", L("The server does not know this key", "เซิร์ฟเวอร์ไม่รู้จักกุญแจนี้"),
      <><p>{L(`${origin} answers, but not to this key. Copy the whole line of the token file and try again.`, `${origin} ตอบ แต่ไม่รับกุญแจนี้ คัดลอกทั้งบรรทัดจากไฟล์โทเคนแล้วลองใหม่`)}</p>
        <KeyForm onKey={onKey} again /></>);
    case "webkit": return say("bad", L("Safari does not let this page call http://localhost", "Safari ไม่ให้หน้านี้เรียก http://localhost"),
      <><p>{L("That goes for every browser on an iPad or iPhone too, and there localhost would be the tablet itself. What works:", "ทุกเบราว์เซอร์บน iPad และ iPhone ก็เหมือนกัน และที่นั่น localhost คือตัวแท็บเล็ตเอง ทางที่ใช้ได้:")}</p>
        <ul>
          <li>{L("On the Mac where the agents live: open this page in Chrome.", "บน Mac ที่เอเจนต์อยู่: เปิดหน้านี้ใน Chrome")}</li>
          <li>{L("In Safari and on the iPad: the https address of that Mac on your tailnet. tailscale serve gives it one, and the server must let that name in.", "ใน Safari และบน iPad: ใช้ที่อยู่ https ของ Mac เครื่องนั้นใน tailnet ซึ่ง tailscale serve สร้างให้ และเซิร์ฟเวอร์ต้องยอมรับชื่อนั้น")}</li>
        </ul>
        <HostForm onHost={onHost} /></>);
    case "mixed": return say("bad", L("The browser refuses this address", "เบราว์เซอร์ไม่ยอมไปที่อยู่นี้"),
      <><p>{L(`This page is https and ${origin} is plain http, so no request leaves the browser. Give the server an https address, for example with tailscale serve.`, `หน้านี้เป็น https แต่ ${origin} เป็น http ธรรมดา เบราว์เซอร์จึงไม่ส่งอะไรออกไป ให้เซิร์ฟเวอร์มีที่อยู่ https เช่นด้วย tailscale serve`)}</p>
        <HostForm onHost={onHost} /></>);
    case "down": return say("bad", asOf ? L(`No answer since ${asOf}. The board below is old`, `ไม่มีคำตอบตั้งแต่ ${asOf} กระดานข้างล่างเป็นของเก่า`) : L(`No answer from ${origin}`, `ไม่มีคำตอบจาก ${origin}`),
      <p>{L("Bridge keeps trying. If the server is not running, start it with", "Bridge จะลองต่อไปเรื่อย ๆ ถ้าเซิร์ฟเวอร์ยังไม่ได้เปิด เปิดด้วย")}{" "}
        <code>maw herdr serve --token-file ~/.maw-herdr-token --listen 127.0.0.1:3456</code>{" "}
        {L("If it runs, it may not know this page: it lets in what --allow-origin names.", "ถ้าเปิดอยู่ มันอาจยังไม่รู้จักหน้านี้ เพราะรับเฉพาะหน้าที่บอกไว้ใน --allow-origin")}</p>);
  }
}
