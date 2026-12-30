import { useCallback, useEffect, useLayoutEffect, useState } from "react";

/** The board for a screen across the room: the whole screen, which stays awake. */
export function useStage(): [stage: boolean, turn: (on: boolean) => void] {
  const [stage, setStage] = useState(false);

  const turn = useCallback((on: boolean) => {
    setStage(on);
    // Where the browser has no full screen the page still changes.
    if (on) void document.documentElement.requestFullscreen?.().catch(() => undefined);
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!stage) return;
    let lock: WakeLockSentinel | undefined, over = false;
    const hold = async () => {
      // the browser takes the lock away whenever the page is hidden
      if (document.hidden || (lock && !lock.released)) return;
      try {
        const got = await navigator.wakeLock?.request("screen");
        if (over) void got?.release(); else lock = got;
      } catch { /* a low battery may refuse it */ }
    };
    const left = () => { if (!document.fullscreenElement) setStage(false); };
    const seen = () => void hold();
    void hold();
    document.addEventListener("visibilitychange", seen);
    document.addEventListener("fullscreenchange", left);
    return () => {
      over = true;
      void lock?.release();
      document.removeEventListener("visibilitychange", seen);
      document.removeEventListener("fullscreenchange", left);
    };
  }, [stage]);

  // before the board is painted, and measured again whenever the screen changes its size
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-stage", stage);
    if (stage) window.dispatchEvent(new Event("resize"));
  }, [stage]);

  return [stage, turn];
}
