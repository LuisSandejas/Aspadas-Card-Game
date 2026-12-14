// Prompts for every kind of decision the engine can ask of the local player.
import { motion } from "framer-motion";
import { type Card, type Suit, SUIT_INFO, cardName } from "../engine/cards";
import type { Decision, GameState } from "../engine/game";
import type { Ruleset } from "../engine/rules";
import { CardView } from "./CardView";
import { SuitEmblem } from "./art/Emblems";
import { suitText } from "./text";

/** Headline + sub text for the action bar. */
export function promptFor(d: Decision, v: GameState, selected: string[]): { title: string; sub: string } {
  const p = v.seats[d.seat];
  switch (d.kind) {
    case "muster":
      return { title: "Muster your ranks", sub: `Choose up to ${d.max} card${d.max > 1 ? "s" : ""} to send back for fresh recruits — or keep your hand as dealt.` };
    case "turn":
      return selected.length
        ? { title: "Deploy?", sub: `Tap the ${cardName(p.hand.find((c) => c.id === selected[0]) ?? p.hand[0])} again — or press Deploy.` }
        : { title: "Your move", sub: p.command && !p.commandUsed && v.rules.commands ? "Deploy a card, issue your Command, or pass to hold the line." : "Deploy a card, or pass to hold the line." };
    case "extra":
      return { title: "Oros — the coffers open", sub: d.hire ? "Deploy another card from hand, or hire the top card of the Draw Pile." : d.optional ? "You may deploy one extra card." : "Deploy one extra card." };
    case "protect":
      return { title: v.rules.copasBless ? "Copas — bestow a Blessing" : "Copas — raise a shield", sub: "Choose one of your Numbered cards." };
    case "stun":
      return { title: v.conscript ? "Stun" : "Bastos — break their line", sub: "Choose an enemy card to stun down to 1 power." };
    case "banish":
      return { title: "Officer — strike one down", sub: "Choose an unprotected enemy card to send to the discard." };
    case "study":
      return { title: "Libros — the scrolls", sub: "Keep one card; the rest go to the bottom of the Draw Pile." };
    case "recover":
      return { title: "Medic — tend the fallen", sub: "Return one card from your discard pile to your hand." };
    case "decree":
      return { title: "The Commander decrees", sub: "Choose which suit's power to unleash." };
    case "conscript":
      return { title: "Scorched Earth!", sub: `Choose ${d.count} card${d.count > 1 ? "s" : ""} to throw into the fire. They deploy with no abilities.` };
  }
}

export function PickModal({ d, rules, onPick }: { d: Extract<Decision, { kind: "study" | "recover" }>; rules: Ruleset; onPick: (id: string) => void }) {
  return (
    <motion.div className="modal-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="pick-modal" initial={{ y: 40, scale: 0.94 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 24 }}>
        <h2>{d.kind === "study" ? "The Scrolls of Libros" : "The Medic's Tent"}</h2>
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
  return (
    <motion.div className="modal-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="decree-modal" initial={{ y: 40, scale: 0.94 }} animate={{ y: 0, scale: 1 }}>
        <h2>The King's Decree</h2>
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
