// Prompts for every kind of choice the engine may ask of the local player.
import { motion } from "framer-motion";
import { type Card, type Suit, SUIT_INFO, cardName } from "../engine/cards";
import type { Decision, GameState } from "../engine/game";
import type { Ruleset } from "../engine/rules";
import { CardView } from "./CardView";
import { SuitEmblem } from "./art/Emblems";
import { suitText } from "./text";
import { type CardSetId, useCardSet } from "./art/sets";

const ROYAL: Record<CardSetId, { J: string; Q: string; K: string; X: string }> = {
  kapuluan: { J: "The Babaylan", Q: "The Dayang", K: "The Datu", X: "Sunog" },
  castoria: { J: "The Medic", Q: "The Officer", K: "The Commander", X: "Scorched Earth" },
};

/** Headline and lesser text for the action bar. */
export function promptFor(d: Decision, v: GameState, selected: string[], set: CardSetId = "kapuluan"): { title: string; sub: string } {
  const p = v.seats[d.seat];
  const R = ROYAL[set];
  switch (d.kind) {
    case "muster":
      return { title: "Muster your host", sub: `Choose as many as ${d.max} card${d.max > 1 ? "s" : ""} to send away for fresh ones, or keep your hand as it was dealt.` };
    case "turn":
      return selected.length
        ? { title: "Send it forth?", sub: `Touch the ${cardName(p.hand.find((c) => c.id === selected[0]) ?? p.hand[0])} once more, or press Deploy.` }
        : { title: "Your move", sub: p.command && !p.commandUsed && v.rules.commands ? "Send a card into the field, give your Command, or pass and hold the line." : "Send a card into the field, or pass and hold the line." };
    case "extra":
      return { title: "Oros: the coffers open", sub: d.hire ? "Send another card from your hand, or hire the top card of the Draw Pile." : d.optional ? "You may send forth one card more." : "Send forth one card more." };
    case "protect":
      return { title: v.rules.copasBless ? "Copas: bestow a blessing" : "Copas: raise a shield", sub: "Choose one of your Numbered cards." };
    case "stun":
      return { title: v.conscript ? "Stun" : "Bastos: break their line", sub: "Choose an enemy card to stun, so that it falls to 1 power." };
    case "banish": {
      const last = v.log.slice().reverse().find((e) => e.seat === d.seat && (e.type === "command" || e.type === "play" || e.type === "hire"));
      if (last?.type === "command") return { title: "Fell the Molave", sub: "Choose the enemy card your axes shall bring down." };
      return { title: `${R.Q} strikes`, sub: "Choose an unshielded enemy card to send to the discard pile." };
    }
    case "study":
      return { title: "Libros: the scrolls", sub: "Keep one card, and the rest sink to the bottom of the Draw Pile." };
    case "recover":
      return { title: `${R.J} tends the fallen`, sub: "Raise one card from your discard pile and return it to your hand." };
    case "decree":
      return { title: `${R.K} decrees`, sub: "Choose which suit shall lend its power." };
    case "conscript":
      return { title: `${R.X}!`, sub: `Choose ${d.count} card${d.count > 1 ? "s" : ""} to cast into the fire. They enter the field, but no power awakens.` };
  }
}

export function PickModal({ d, rules, onPick }: { d: Extract<Decision, { kind: "study" | "recover" }>; rules: Ruleset; onPick: (id: string) => void }) {
  const set = useCardSet();
  return (
    <motion.div className="modal-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="pick-modal" initial={{ y: 40, scale: 0.94 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 24 }}>
        <h2>{d.kind === "study" ? "The Scrolls of Libros" : set === "kapuluan" ? "The Babaylan's Hut" : "The Medic's Tent"}</h2>
        <p>{d.kind === "study" ? "Keep one. The others sink to the bottom of the Draw Pile." : "Choose a fallen card to return to your hand."}</p>
        <div className="pick-row">
          {d.options.map((c: Card, i) => (
            <motion.div key={c.id} initial={{ y: 60, rotateY: 180, opacity: 0 }} animate={{ y: 0, rotateY: 0, opacity: 1 }} transition={{ delay: 0.08 * i, type: "spring", stiffness: 200, damping: 20 }}>
              <CardView card={c} rules={rules} className="pick-card" onClick={() => onPick(c.id)} layout={false} />
            </motion.div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function DecreeModal({ rules, onSuit }: { rules: Ruleset; onSuit: (s: Suit) => void }) {
  const set = useCardSet();
  return (
    <motion.div className="modal-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="decree-modal" initial={{ y: 40, scale: 0.94 }} animate={{ y: 0, scale: 1 }}>
        <h2>The Decree of {ROYAL[set].K.replace(/^The /, "the ")}</h2>
        <p className="decree-sub">Name the suit whose power shall be heard once more.</p>
        <div className="decree-row">
          {(["O", "C", "L", "B"] as Suit[]).map((s) => (
            <button key={s} className={`decree s-${s}`} onClick={() => onSuit(s)}>
              <SuitEmblem suit={s} size={64} />
              <b>{SUIT_INFO[s].name}</b>
              <small>{suitText(s, rules)}</small>
            </button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
