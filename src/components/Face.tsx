import { useEffect, useState } from "react";
import { face } from "../../kit/people.ts";
import { mask, plainText } from "../../kit/screen.ts";
import type { Agent } from "../lib/api";

const LINES = 24, WIDTH = 520, HEIGHT = 330;

/**
 * Who it is: one colour and letters for one name, the same on every page. Under
 * a mouse it shows the last lines of the real screen; the row opens all of it.
 */
export function Face({ agent, preview, onOpen }: { agent: Agent; preview: string | undefined; onOpen: () => void }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const { letters, colour } = face(agent);

  useEffect(() => {
    if (!at) return;
    const away = () => setAt(null);
    window.addEventListener("scroll", away, { passive: true });
    return () => window.removeEventListener("scroll", away);
  }, [at]);

  return (
    <span className="face" aria-hidden="true" style={{ background: colour }}
      onClick={() => { setAt(null); onOpen(); }}
      onPointerEnter={event => {
        if (event.pointerType !== "mouse" || !preview) return;
        const box = event.currentTarget.getBoundingClientRect(), below = box.bottom + 6;
        setAt({
          left: Math.max(8, Math.min(box.left, innerWidth - WIDTH - 8)),
          top: below + HEIGHT > innerHeight ? Math.max(8, box.top - HEIGHT - 6) : below,
        });
      }}
      onPointerLeave={() => setAt(null)}>
      {letters}
      {at && preview && (
        <span className="peek" style={{ left: at.left, top: at.top, width: WIDTH, height: HEIGHT }}>
          <span>{mask(plainText(preview)).trimEnd().split("\n").slice(-LINES).join("\n")}</span>
        </span>
      )}
    </span>
  );
}
