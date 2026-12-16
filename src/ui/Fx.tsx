// Effects layer: turns engine log events into sound, toasts, flashes and banners.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { GameEvent, GameState } from "../engine/game";
import { cardFromId, kindOf } from "../engine/cards";
import type { Sfx } from "./audio";

export interface Toast {
  k: number;
  text: string;
  tone: "info" | "good" | "bad" | "gold";
}

export interface Banner {
  k: number;
  title: string;
  sub: string;
  tone: "good" | "bad" | "even" | "gold";
}

export function sfxFor(e: GameEvent, myTeam: number, v: GameState): Sfx | null {
  switch (e.type) {
    case "deal":
    case "roundStart":
      return "shuffle";
    case "play": {
      const c = e.ids?.[0] ? cardFromId(e.ids[0]) : null;
      if (c && kindOf(c) === "royal") return "fanfare";
      return "place";
    }
    case "hire":
      return "coin";
    case "spy":
      return "spy";
    case "draw":
    case "muster":
      return "draw";
    case "pass":
    case "autopass":
      return "pass";
    case "protect":
      return "bless";
    case "stun":
      return "club";
    case "banish":
      return "sword";
    case "study":
    case "recover":
      return "page";
    case "decree":
      return "fanfare";
    case "joker":
      return "fire";
    case "conscript":
      return "place";
    case "command":
      return "horn";
    case "recharge":
      return "fanfare";
    case "roundEnd":
      return e.winner === null || e.winner === undefined ? "roundLose" : e.winner === myTeam ? "roundWin" : "roundLose";
    case "matchEnd":
      return v.winner === myTeam ? "victory" : "defeat";
    default:
      return null;
  }
}

/** Flash a card on the table by its data-cid (stun crack, blessing glow, strike). */
export function flashCard(id: string, kind: string) {
  requestAnimationFrame(() => {
    const el = document.querySelector(`[data-cid="${CSS.escape(id)}"]`) as HTMLElement | null;
    if (!el) return;
    el.classList.remove("fx-stun", "fx-protect", "fx-banish", "fx-play");
    void el.offsetWidth;
    el.classList.add(`fx-${kind}`);
    window.setTimeout(() => el.classList.remove(`fx-${kind}`), 1200);
  });
}

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const k = useRef(0);
  const push = (text: string, tone: Toast["tone"] = "info") => {
    const t = { k: ++k.current, text, tone };
    setToasts((ts) => [...ts.slice(-3), t]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.k !== t.k)), 3600);
  };
  return { toasts, push };
}

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="toasts" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div key={t.k} layout className={`toast ${t.tone}`} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30, transition: { duration: 0.25 } }}>
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function BannerView({ banner, onDone }: { banner: Banner | null; onDone: () => void }) {
  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, [banner, onDone]);
  return (
    <AnimatePresence>
      {banner && (
        <motion.div key={banner.k} className={`banner ${banner.tone}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }} onClick={onDone}>
          <motion.div className="banner-ribbon" initial={{ scaleX: 0.2, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 18 }}>
            <motion.h1 initial={{ letterSpacing: "0.5em", opacity: 0 }} animate={{ letterSpacing: "0.12em", opacity: 1 }} transition={{ delay: 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
              {banner.title}
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
              {banner.sub}
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Embers rising during Scorched Earth. */
export function Embers({ on }: { on: boolean }) {
  return (
    <AnimatePresence>
      {on && (
        <motion.div className="embers" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 1.2 } }}>
          {Array.from({ length: 28 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.31}s`, animationDuration: `${2.4 + (i % 5) * 0.4}s` }} />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
