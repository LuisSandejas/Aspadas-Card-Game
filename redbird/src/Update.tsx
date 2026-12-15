// Tells a player when a newer version of the game has been published, so that
// everyone at a table plays the same build. Refreshing is safe mid-game: the
// host's game is saved and guests rejoin their room.
import { useEffect, useState } from "react";

const mine = () => [...document.querySelectorAll<HTMLScriptElement>("script[src]")].map((s) => new URL(s.src).pathname).find((p) => /\/assets\/index-[^/]+\.js$/.test(p));

export function UpdateNote() {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const current = mine();
    if (!current) return;
    let alive = true;
    const check = async () => {
      try {
        const html = await (await fetch(`${import.meta.env.BASE_URL}?check=${Date.now()}`, { cache: "no-store" })).text();
        const live = html.match(/\/[^"']*\/assets\/index-[^"']+\.js/)?.[0];
        if (alive && live && live !== current) setStale(true);
      } catch {
        /* offline: try later */
      }
    };
    const t = window.setInterval(check, 90_000);
    const onVis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVis);
    check();
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  if (!stale) return null;
  return (
    <button className="update-note" onClick={() => location.reload()}>
      New version available · tap to refresh
    </button>
  );
}
