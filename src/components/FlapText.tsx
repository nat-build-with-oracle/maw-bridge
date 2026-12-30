import { useEffect, useMemo, useRef, useState } from "react";

// A Solari board does not fade between words. Each drum steps through its
// alphabet until the right glyph lands, so a change is heard and seen as
// travel rather than as a swap. Columns settle left to right because the drums
// are mechanically identical and the earlier ones have less distance to cover.

const ALPHABET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-·:/";
const STEP_MS = 42;
/** A glyph that is on no drum (Thai, an underscore) lands after a few steps. */
const STRANGER_STEPS = 4;

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("th", { granularity: "grapheme" }) : null;
/** Whole characters: a Thai letter keeps its vowel and its tone mark. */
const glyphs = (text: string): string[] =>
  segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);

function stepsBetween(from: string, to: string): number {
  if (from === to) return 0;
  const a = ALPHABET.indexOf(from), b = ALPHABET.indexOf(to);
  return a < 0 || b < 0 ? STRANGER_STEPS : (b - a + ALPHABET.length) % ALPHABET.length;
}

/** Break a long name after a dash, never inside a word. */
function words(drums: string[]): { at: number; drums: string[] }[] {
  const out = [{ at: 0, drums: [] as string[] }];
  drums.forEach((drum, index) => {
    out[out.length - 1].drums.push(drum);
    if (/^[-_./ ]$/.test(drum) && index < drums.length - 1) out.push({ at: index + 1, drums: [] });
  });
  return out;
}

export function FlapText({ value, className, turn = 0 }: {
  value: string; className?: string;
  /** Another number, and all drums start from the blank although the word stays. */
  turn?: number;
}) {
  const target = value.toUpperCase();
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  const turned = useRef(turn);

  useEffect(() => {
    const again = turned.current !== turn;
    turned.current = turn;
    if (current.current === target && !again) return;
    const show = (text: string) => { current.current = text; setShown(text); };
    // Respect the operator's setting: a board that flickers is worse than one
    // that simply updates.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { show(target); return; }

    if (again) show(glyphs(target).map(drum => (/^[-_./ ]$/.test(drum) ? drum : " ")).join(""));
    const from = glyphs(current.current), to = glyphs(target);
    const drums = Array.from({ length: Math.max(from.length, to.length) }, (_, i) => from[i] ?? " ");
    const remaining = drums.map((drum, i) => stepsBetween(drum, to[i] ?? " "));
    const timer = setInterval(() => {
      drums.forEach((drum, i) => {
        if (remaining[i] <= 0) return;
        remaining[i] -= 1;
        drums[i] = remaining[i] === 0 ? to[i] ?? " " : ALPHABET[(ALPHABET.indexOf(drum) + 1) % ALPHABET.length];
      });
      if (remaining.some(steps => steps > 0)) show(drums.join(""));
      else { clearInterval(timer); show(target); }
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [target, turn]);

  const groups = useMemo(() => words(glyphs(shown)), [shown]);
  return (
    <span className={className} data-settling={shown !== target || undefined}>
      <span className="unseen">{value}</span>
      {groups.map(group => (
        <span className="flap-word" key={group.at} aria-hidden="true">
          {group.drums.map((drum, index) => (
            <span className="flap" key={index}>{drum === " " ? " " : drum}</span>
          ))}
        </span>
      ))}
    </span>
  );
}
