import { motion } from "framer-motion";
import { useEffect, useMemo } from "react";
import { RedBird, TokenIcon } from "./art";
import { audio } from "./audio";
import { COLOUR } from "./engine/cards";
import { type GameState, completedColours, isComplete, tableWorth } from "./engine/game";
import { GroupView } from "./Zones";
import { seatColour, seatToken } from "./seats";
import type { Client } from "./room";

const CONFETTI = ["#e0262f", "#f6c344", "#2f86d6", "#2f9a55", "#e978b4", "#ffffff"];

export function Graduation({ s, me, client, onLeave }: { s: GameState; me: number; client: Client; onLeave: () => void }) {
  const w = s.winner!;
  const won = w === me;
  const winner = s.players[w];
  useEffect(() => {
    audio.graduate();
    audio.play("cheer");
  }, []);
  const bits = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        x: Math.random() * 100,
        d: 2.5 + Math.random() * 2.5,
        delay: Math.random() * 1.5,
        c: CONFETTI[i % CONFETTI.length],
        r: Math.random() * 360,
        w: 6 + Math.random() * 6,
      })),
    [],
  );
  const groups = winner.groups.filter((g) => isComplete(s, g));
  const shown = new Set<string>();
  const three = groups.filter((g) => (shown.has(g.colour) ? false : (shown.add(g.colour), true))).slice(0, 3);
  const standings = s.players
    .map((p, i) => ({ i, name: p.name, done: completedColours(s, i).length, cr: tableWorth(s, i) }))
    .sort((a, b) => (a.i === w ? -1 : b.i === w ? 1 : b.done - a.done || b.cr - a.cr));

  return (
    <motion.div className="graduation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
      <div className="grad-sky" />
      <div className="grad-sea" />
      <div className="confetti">
        {bits.map((b, i) => (
          <i key={i} style={{ left: `${b.x}%`, background: b.c, width: b.w, height: b.w * 0.45, animationDuration: `${b.d}s`, animationDelay: `${b.delay}s`, transform: `rotate(${b.r}deg)` }} />
        ))}
      </div>
      <div className="grad-inner">
        <motion.div className="caps" initial={{ y: 80 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 120, damping: 12 }}>
          {[0, 1, 2].map((i) => (
            <motion.span key={i} className="cap" animate={{ y: [0, -140 - i * 30, 0], rotate: [0, 200 + i * 90, 360] }} transition={{ duration: 1.8 + i * 0.2, delay: 0.5 + i * 0.15, ease: "easeOut" }}>
              🎓
            </motion.span>
          ))}
        </motion.div>
        <motion.div className="grad-token" style={{ background: seatColour(w) }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3, type: "spring", stiffness: 200, damping: 10 }}>
          <TokenIcon token={seatToken(w)} size={70} />
        </motion.div>
        <motion.h1 initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }}>
          {won ? "Congratulations, you graduated!" : `${winner.name} graduated!`}
        </motion.h1>
        <p className="grad-sub">{won ? "Three requirements complete. The red bird salutes you." : "Better luck next term. The red bird believes in you."}</p>
        <div className="grad-groups">
          {three.map((g, i) => (
            <motion.div key={g.id} initial={{ y: 40, opacity: 0, rotate: -4 + i * 4 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.8 + i * 0.15 }} title={COLOUR[g.colour].name}>
              <GroupView s={s} g={g} size="table" />
            </motion.div>
          ))}
        </div>
        <ol className="standings">
          {standings.map((r) => (
            <li key={r.i} className={r.i === w ? "win" : ""} style={{ ["--pc" as string]: seatColour(r.i) }}>
              <TokenIcon token={seatToken(r.i)} size={24} />
              <span className="nm">
                {r.name}
                {r.i === me ? " (you)" : ""}
              </span>
              <span>{r.done}/3 ★</span>
              <span>{r.cr} cr</span>
            </li>
          ))}
        </ol>
        <div className="row">
          <button className="btn ghost" onClick={onLeave}>
            Back to menu
          </button>
          {client.isHost ? (
            <button className="btn primary big" onClick={() => (audio.play("shuffle"), client.rematch?.())}>
              Rematch!
            </button>
          ) : (
            <span className="hint">Waiting for the host to start a rematch…</span>
          )}
        </div>
        <RedBird size={60} className="grad-bird" />
      </div>
    </motion.div>
  );
}
