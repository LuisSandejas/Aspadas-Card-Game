// The big moments: each new line in the diary may raise a splash on the table.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { ActionIcon, OfficeIcon, TokenIcon } from "./art";
import { audio, type Sfx } from "./audio";
import { CardFace } from "./Card";
import type { ActionId } from "./engine/cards";
import type { GameEvent, GameState } from "./engine/game";
import { seatColour, seatToken } from "./seats";

type Fx =
  | { id: number; kind: "typhoon" }
  | { id: number; kind: "night" }
  | { id: number; kind: "stamp"; title: string; sub: string; colour: string; icon?: ActionId }
  | { id: number; kind: "gavel"; title: string; sub: string }
  | { id: number; kind: "office"; amount: number; surges: number; sub: string }
  | { id: number; kind: "sparkle"; title: string; sub: string; icon: ActionId }
  | { id: number; kind: "fly"; keys: string[]; from: number; to: number; title: string; swap?: boolean }
  | { id: number; kind: "coins"; from: number; to: number; amount: number }
  | { id: number; kind: "yourturn" };

const DUR: Record<Fx["kind"], number> = {
  typhoon: 2600,
  night: 2200,
  stamp: 1500,
  gavel: 1500,
  office: 1700,
  sparkle: 1600,
  fly: 1300,
  coins: 1200,
  yourturn: 1100,
};

let fxId = 0;
/** `?fast` in the address speeds the table up (for testing). */
export const FX_SPEED = typeof location !== "undefined" && new URLSearchParams(location.search).has("fast") ? 0.2 : 1;
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function toFx(s: GameState, e: GameEvent, me: number): { fx?: DistOmit<Fx, "id">; sfx?: Sfx } {
  const name = (p?: number) => (p === undefined ? "" : p === me ? "You" : s.players[p]?.name ?? "");
  switch (e.t) {
    case "start":
    case "shuffle":
      return { sfx: "shuffle" };
    case "turn":
      return e.p === me ? { fx: { kind: "yourturn" }, sfx: "turn" } : {};
    case "draw":
      return { sfx: "draw" };
    case "bank":
      return { sfx: "bank" };
    case "place":
    case "move":
      return { sfx: "place" };
    case "receive":
      return { sfx: "receive" };
    case "discard":
      return { sfx: "draw" };
    case "action":
      switch (e.key) {
        case "A_typhoon":
          return { fx: { kind: "typhoon" }, sfx: "storm" };
        case "A_allnighter":
          return { fx: { kind: "night" }, sfx: "night" };
        case "A_fine":
          return { fx: { kind: "stamp", title: "OVERDUE!", sub: `${name(e.to)} owe${e.to === me ? "" : "s"} a 5 cr Library Fine`, colour: "#d8342c", icon: "fine" }, sfx: "stamp" };
        case "A_transfer":
          return { fx: { kind: "stamp", title: "CREDIT TRANSFER", sub: `${name(e.p)} filed for ${name(e.to) === "You" ? "your" : name(e.to) + "'s"} group`, colour: "#8f5bdc", icon: "transfer" }, sfx: "stamp" };
        case "A_snipe":
          return { fx: { kind: "stamp", title: "WAITLIST SNIPE", sub: `${name(e.p)} is after a seat`, colour: "#2f86d6", icon: "snipe" }, sfx: "zip" };
        case "A_adddrop":
          return { fx: { kind: "stamp", title: "ADD / DROP", sub: `${name(e.p)} wants to swap with ${name(e.to)}`, colour: "#2f9a55", icon: "adddrop" }, sfx: "zip" };
        case "A_priority":
          return { fx: { kind: "stamp", title: "PRIORITY ENROLMENT", sub: `${name(e.p)} is after ${name(e.to) === "You" ? "your" : name(e.to) + "'s"} seat`, colour: "#a3264a", icon: "priority" }, sfx: "stamp" };
        case "A_clawback":
          return { fx: { kind: "stamp", title: "CLAWBACK", sub: `${name(e.p)} reaches into ${name(e.to) === "You" ? "your" : name(e.to) + "'s"} bank`, colour: "#2f6b4f", icon: "clawback" }, sfx: "stamp" };
        case "A_raid":
          return { fx: { kind: "stamp", title: "LOCKER RAID", sub: `${name(e.p)} opens ${name(e.to) === "You" ? "your" : name(e.to) + "'s"} locker`, colour: "#4a4f63", icon: "raid" }, sfx: "zip" };
      }
      return { sfx: "place" };
    case "oh":
      return { fx: { kind: "office", amount: e.amount ?? 0, surges: e.keys?.length ?? 0, sub: e.text }, sfx: (e.keys?.length ?? 0) > 0 ? "surge" : "door" };
    case "appeal":
      return { fx: { kind: "gavel", title: "OBJECTION!", sub: `${name(e.p)} file${e.p === me ? "" : "s"} an Academic Appeal` }, sfx: "gavel" };
    case "cancel":
      return { fx: { kind: "stamp", title: "APPEAL APPROVED", sub: `${name(e.p)} ${e.p === me ? "are" : "is"} spared`, colour: "#2f9a55", icon: "appeal" }, sfx: "stamp" };
    case "pay":
      return e.amount ? { fx: { kind: "coins", from: e.p!, to: e.to!, amount: e.amount }, sfx: "coin" } : {};
    case "transfer":
      return { fx: { kind: "fly", keys: e.keys ?? [], from: e.to!, to: e.p!, title: "TRANSFERRED" }, sfx: "zip" };
    case "snipe":
      return { fx: { kind: "fly", keys: e.key ? [e.key] : [], from: e.to!, to: e.p!, title: "SNIPED!" }, sfx: "zip" };
    case "swap":
      return { fx: { kind: "fly", keys: e.keys ?? [], from: e.p!, to: e.to!, title: "SWAPPED!", swap: true }, sfx: "zip" };
    case "honour":
      return {
        fx: e.key === "A_deans" ? { kind: "sparkle", title: "DEAN'S LIST", sub: e.text, icon: "deans" } : { kind: "sparkle", title: "DISTINCTION", sub: e.text, icon: "distinction" },
        sfx: "sparkle",
      };
    case "block":
      return { fx: { kind: "stamp", title: "SEALED!", sub: `The Warden's Seal stops ${name(e.to)}`, colour: "#2f9a55", icon: "appeal" }, sfx: "stamp" };
    case "debt":
      return { fx: { kind: "stamp", title: "DEBT CHIP", sub: `${name(e.p)} owe${e.p === me ? "" : "s"} ${name(e.to) === "You" ? "you" : name(e.to)} ${e.amount} cr`, colour: "#b8392c" }, sfx: "stamp" };
    case "settle":
      return e.amount ? { fx: { kind: "coins", from: e.p!, to: e.to!, amount: e.amount }, sfx: "coin" } : {};
    case "claw":
      return e.amount ? { fx: { kind: "coins", from: e.to!, to: e.p!, amount: e.amount }, sfx: "coin" } : {};
    case "raid":
      return { sfx: "zip" };
    case "peek":
    case "seal":
    case "hall":
      return { sfx: "select" };
    case "graduate":
      return {};
  }
  return {};
}

export function Effects({ s, me, onBusy }: { s: GameState; me: number; onBusy?: (b: boolean) => void }) {
  const last = useRef(s.n);
  const [queue, setQueue] = useState<Fx[]>([]);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    const fresh = s.log.filter((e) => e.n > last.current);
    last.current = s.n;
    if (!fresh.length) return;
    const add: Fx[] = [];
    let delay = 0;
    for (const e of fresh) {
      const { fx, sfx } = toFx(s, e, me);
      if (sfx) {
        const d = delay;
        if (d) setTimeout(() => audio.play(sfx), d);
        else audio.play(sfx);
        delay += 90;
      }
      if (fx) add.push({ ...(fx as Fx), id: ++fxId });
    }
    if (add.length) setQueue((q) => [...q, ...add].slice(-5));
  }, [s.n]);

  const cur = queue[0];
  useEffect(() => {
    onBusy?.(!!cur && cur.kind !== "yourturn");
  }, [cur?.id]);
  useEffect(() => {
    if (!cur) return;
    if (cur.kind === "typhoon") setShake((x) => x + 1);
    // with a long line waiting, hurry each one along
    const t = setTimeout(() => setQueue((q) => q.slice(1)), (DUR[cur.kind] * FX_SPEED) / (queue.length > 2 ? 1.8 : 1));
    return () => clearTimeout(t);
  }, [cur?.id]);

  useEffect(() => {
    if (!shake) return;
    const el = document.querySelector(".table");
    el?.classList.remove("shake");
    void (el as HTMLElement | null)?.offsetWidth;
    el?.classList.add("shake");
  }, [shake]);

  return (
    <div className="fx-layer" aria-live="polite">
      <AnimatePresence>{cur && <Splash key={cur.id} fx={cur} s={s} me={me} />}</AnimatePresence>
    </div>
  );
}

function Splash({ fx, s, me }: { fx: Fx; s: GameState; me: number }) {
  const name = (p: number) => (p === me ? "You" : s.players[p]?.name ?? "");
  switch (fx.kind) {
    case "yourturn":
      return (
        <motion.div className="fx-yourturn" initial={{ scale: 0.4, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 1.3, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 15 }}>
          Your turn!
        </motion.div>
      );
    case "typhoon":
      return (
        <motion.div className="fx-typhoon" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
          <div className="rain" />
          <div className="rain r2" />
          <motion.div className="t8" initial={{ y: -200, rotate: -20 }} animate={{ y: 0, rotate: [0, 8, -6, 4, 0] }} transition={{ type: "spring", stiffness: 120, damping: 9 }}>
            <ActionIcon id="typhoon" size={140} />
          </motion.div>
          <motion.div className="fx-title" initial={{ x: -300 }} animate={{ x: 0 }} transition={{ type: "spring", stiffness: 160, damping: 14, delay: 0.15 }}>
            TYPHOON SIGNAL No. 8
          </motion.div>
          <div className="fx-sub">Classes cancelled! Everyone chips in 2 cr for hotpot.</div>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <motion.span
              key={i}
              className="leaf"
              initial={{ x: -120, y: 80 + i * 60, rotate: 0 }}
              animate={{ x: "110vw", y: 40 + i * 55, rotate: 720 }}
              transition={{ duration: 1.6 + i * 0.15, delay: i * 0.12, ease: "easeIn" }}
            >
              {["🍃", "🌂", "📄", "🍃", "📄", "🍂"][i]}
            </motion.span>
          ))}
        </motion.div>
      );
    case "night":
      return (
        <motion.div className="fx-night" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35, ease: "easeOut" } }}>
          {/* Night, then a soft dawn faded in on top: opacity only, so nothing jumps or flashes white. */}
          <div className="sky" style={{ background: "linear-gradient(#0b1030,#1b2050)" }} />
          <motion.div className="sky dawn" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.6] }} transition={{ duration: 1.9, times: [0, 0.55, 1], ease: "easeInOut" }} />
          <motion.div className="sunrise" initial={{ y: 120 }} animate={{ y: [120, 120, 10] }} transition={{ duration: 2, times: [0, 0.55, 1] }} />
          <div className="night-stars">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 23) % 60}%`, animationDelay: `${i * 0.1}s` }} />
            ))}
          </div>
          <motion.div className="night-icon" initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 12 }}>
            <ActionIcon id="allnighter" size={130} />
            <span className="steam s1" />
            <span className="steam s2" />
          </motion.div>
          <div className="fx-title light">ALL-NIGHTER</div>
          <div className="fx-sub light">Draw 2. Sleep is optional.</div>
        </motion.div>
      );
    case "stamp":
      return (
        <motion.div className="fx-stamp-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          {fx.icon && (
            <motion.div className="stamp-icon" initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
              <ActionIcon id={fx.icon} size={90} />
            </motion.div>
          )}
          <motion.div
            className="fx-stamp"
            style={{ color: fx.colour, borderColor: fx.colour }}
            initial={{ scale: 3, rotate: -18, opacity: 0 }}
            animate={{ scale: 1, rotate: -8, opacity: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 18 }}
          >
            {fx.title}
          </motion.div>
          <div className="fx-sub">{fx.sub}</div>
        </motion.div>
      );
    case "gavel":
      return (
        <motion.div className="fx-stamp-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="gavel" initial={{ rotate: -50, y: -30 }} animate={{ rotate: [-50, 10, -30, 10] }} transition={{ duration: 0.7, times: [0, 0.35, 0.6, 1] }}>
            <ActionIcon id="appeal" size={120} />
          </motion.div>
          <motion.div className="fx-title" initial={{ scale: 0.3 }} animate={{ scale: [0.3, 1.2, 1] }} transition={{ delay: 0.25 }}>
            {fx.title}
          </motion.div>
          <div className="fx-sub">{fx.sub}</div>
        </motion.div>
      );
    case "office":
      return (
        <motion.div className="fx-stamp-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="door" initial={{ rotateY: 80 }} animate={{ rotateY: 0 }} transition={{ type: "spring", stiffness: 160, damping: 12 }}>
            <OfficeIcon size={120} />
          </motion.div>
          {fx.surges > 0 && (
            <motion.div className="surge-badge" initial={{ scale: 0, rotate: -30 }} animate={{ scale: [0, 1.5, 1], rotate: 8 }} transition={{ delay: 0.3 }}>
              ×{2 ** fx.surges}
              <small>EXAM WEEK SURGE</small>
            </motion.div>
          )}
          <motion.div className="fx-title" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
            {fx.amount} cr
          </motion.div>
          <div className="fx-sub">{fx.sub}</div>
          {Array.from({ length: 8 }, (_, i) => (
            <motion.span key={i} className="coin-fly" initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(i * 0.8) * 160, y: Math.sin(i * 0.8) * 120 - 40, opacity: 0 }} transition={{ duration: 1, delay: 0.3 + i * 0.03 }} />
          ))}
        </motion.div>
      );
    case "sparkle":
      return (
        <motion.div className="fx-stamp-wrap sparkle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 12 }}>
            <ActionIcon id={fx.icon} size={130} />
          </motion.div>
          <div className="fx-title gold">{fx.title}</div>
          <div className="fx-sub">{fx.sub}</div>
          {Array.from({ length: 16 }, (_, i) => (
            <motion.i
              key={i}
              className="spark"
              initial={{ x: 0, y: 0, scale: 0 }}
              animate={{ x: Math.cos(i * 0.4) * (120 + (i % 3) * 40), y: Math.sin(i * 0.4) * (100 + (i % 3) * 30), scale: [0, 1.2, 0] }}
              transition={{ duration: 1.2, delay: 0.1 + (i % 4) * 0.05 }}
            />
          ))}
        </motion.div>
      );
    case "fly":
      return (
        <motion.div className="fx-stamp-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="fly-row">
            <Who p={fx.from} s={s} me={me} />
            <div className="fly-track">
              {fx.keys.slice(0, 4).map((k, i) => (
                <motion.div
                  key={i}
                  className="fly-card"
                  initial={{ x: fx.swap && i === 1 ? 110 : -110, rotate: -10, opacity: 0 }}
                  animate={{ x: fx.swap && i === 1 ? -110 : 110, rotate: 10, opacity: [0, 1, 1, 0.9] }}
                  transition={{ duration: 0.9, delay: i * 0.1, ease: "easeInOut" }}
                  style={{ top: i * 8 }}
                >
                  <CardFace k={k} />
                </motion.div>
              ))}
            </div>
            <Who p={fx.to} s={s} me={me} />
          </div>
          <motion.div className="fx-stamp small" initial={{ scale: 2.5, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={{ delay: 0.6, type: "spring", stiffness: 500, damping: 18 }}>
            {fx.title}
          </motion.div>
        </motion.div>
      );
    case "coins":
      return (
        <motion.div className="fx-coins" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <Who p={fx.from} s={s} me={me} />
          <div className="coin-track">
            {Array.from({ length: Math.min(8, Math.max(2, fx.amount)) }, (_, i) => (
              <motion.span key={i} className="coin-fly" initial={{ x: -80, y: 0, opacity: 0 }} animate={{ x: 80, y: [0, -30, 0], opacity: [0, 1, 1, 0] }} transition={{ duration: 0.7, delay: i * 0.06 }} />
            ))}
          </div>
          <Who p={fx.to} s={s} me={me} />
          <div className="coin-amt">
            {name(fx.from)} → {name(fx.to)}: <b>{fx.amount} cr</b>
          </div>
        </motion.div>
      );
  }
}

function Who({ p, s, me }: { p: number; s: GameState; me: number }) {
  return (
    <div className="who" style={{ ["--pc" as string]: seatColour(p) }}>
      <span className="tok">
        <TokenIcon token={seatToken(p)} size={34} />
      </span>
      <span>{p === me ? "You" : s.players[p]?.name}</span>
    </div>
  );
}
