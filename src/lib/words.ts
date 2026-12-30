// The words of the page, English and Thai side by side where they are used:
// L("Waiting", "รออยู่"). Those about states and answers come from the kit.
import type { Lang } from "../../kit/states.ts";

const KEY = "bridge-lang";
const read = (): Lang => {
  try {
    const chosen = localStorage.getItem(KEY);
    if (chosen === "en" || chosen === "th") return chosen;
  } catch { /* no storage: by the browser */ }
  return typeof navigator !== "undefined" && /^th\b/i.test(navigator.language ?? "") ? "th" : "en";
};

let now: Lang = read();
export const lang = (): Lang => now;
export const L = (en: string, th: string): string => (now === "th" ? th : en);

export function setLang(next: Lang): void {
  now = next;
  try { localStorage.setItem(KEY, next); } catch { /* it lasts until the page goes */ }
}
