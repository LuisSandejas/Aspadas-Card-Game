import { motion } from "framer-motion";
import type { CSSProperties } from "react";
import { ActionIcon, CardBackArt, CreditScene, OfficeIcon, SubjectIcon } from "./art";
import { COLOUR, DEFS, type CardDef, type Colour } from "./engine/cards";

export const RULE: Record<string, string> = {
  A_transfer: "Take a completed group from another player.",
  A_appeal: "Cancel a card played against you. Play it any time.",
  A_snipe: "Take one course from another player's unfinished group.",
  A_adddrop: "Swap one of your unfinished courses for one of theirs.",
  A_fine: "One player pays you 5 cr.",
  A_typhoon: "Every other player pays you 2 cr.",
  A_allnighter: "Draw 2 cards.",
  A_distinction: "Put on a completed group. Its fee rises by 3 cr.",
  A_deans: "Put on a group with a Distinction. Fee +4 cr more.",
  A_surge: "Play with Office Hours to double the fee. Uses a play.",
  OH_tutor: "One player of your choice pays you the fee of any group.",
};
export function ruleOf(d: CardDef): string {
  if (RULE[d.key]) return RULE[d.key];
  if (d.kind === "oh") return `Everyone pays you the fee of one of your ${COLOUR[d.colours![0]].short} or ${COLOUR[d.colours![1]].short} groups.`;
  if (d.kind === "credit") return "Bank it. Credits are currency.";
  if (d.key === "X_free") return "Counts as any colour, but needs a real course beside it.";
  if (d.kind === "cross") return "Counts as either colour. Move it free on your turn.";
  return "";
}

const ACTION_BG: Record<string, string> = {
  transfer: "#efe2ff",
  appeal: "#ffe9cf",
  snipe: "#dcefff",
  adddrop: "#e3f7e2",
  fine: "#ffe0e0",
  typhoon: "#dde3ee",
  allnighter: "#e4e6ff",
  distinction: "#fff3c4",
  deans: "#e0e8ff",
  surge: "#ffe4e4",
};
const CREDIT_BG: Record<number, [string, string]> = {
  1: ["#4cc9c0", "#1f8f87"],
  2: ["#7bd36b", "#3c9a34"],
  3: ["#5fa8ff", "#2c6fd1"],
  4: ["#b48cff", "#7650d6"],
  5: ["#ffb24a", "#e0731c"],
  10: ["#ffd84a", "#d6a10a"],
};

const Ladder = ({ c, n }: { c: Colour; n?: number }) => (
  <div className="ladder">
    {COLOUR[c].ladder.map((v, i) => (
      <span key={i} className={n !== undefined && i === Math.min(n, COLOUR[c].need) - 1 ? "on" : ""}>
        <i>{i + 1 === COLOUR[c].need ? "★" : i + 1}</i>
        {v}
      </span>
    ))}
  </div>
);

export function CardFace({ k }: { k: string }) {
  const d = DEFS[k];
  if (!d) return <CardBack />;
  const val = <div className="val">{d.value}</div>;
  switch (d.kind) {
    case "credit": {
      const [a, b] = CREDIT_BG[d.value] ?? CREDIT_BG[1];
      return (
        <div className="face credit" style={{ "--a": a, "--b": b } as CSSProperties}>
          <div className="chip" />
          <div className="big">{d.value}</div>
          <div className="cr">cr</div>
          <div className="scene">
            <CreditScene value={d.value} size={52} />
          </div>
          <div className="name">{d.name}</div>
          <div className="wave" />
        </div>
      );
    }
    case "course": {
      const c = d.colours![0];
      return (
        <div className="face course" style={{ "--c": COLOUR[c].hex, "--tx": COLOUR[c].ink } as CSSProperties}>
          <div className="band">
            <span>{COLOUR[c].short}</span>
          </div>
          {val}
          <div className="icon">
            <SubjectIcon colour={c} size={46} />
          </div>
          <div className="name">{d.name}</div>
          <Ladder c={c} />
        </div>
      );
    }
    case "cross": {
      if (d.any)
        return (
          <div className="face cross free">
            <div className="band rainbow">
              <span>Any colour</span>
            </div>
            {val}
            <div className="stamp-any">ANYTHING COUNTS</div>
            <div className="name">{d.name}</div>
            <div className="rule">{ruleOf(d)}</div>
          </div>
        );
      const [a, b] = d.colours!;
      return (
        <div className="face cross" style={{ "--a": COLOUR[a].hex, "--b": COLOUR[b].hex, "--ia": COLOUR[a].ink, "--ib": COLOUR[b].ink } as CSSProperties}>
          <div className="split" />
          {val}
          <div className="duo">
            <SubjectIcon colour={a} size={34} />
            <span className="flip">⇄</span>
            <SubjectIcon colour={b} size={34} />
          </div>
          <div className="name">{d.name}</div>
          <div className="tags">
            <span style={{ background: COLOUR[a].hex, color: COLOUR[a].ink }}>{COLOUR[a].short}</span>
            <span style={{ background: COLOUR[b].hex, color: COLOUR[b].ink }}>{COLOUR[b].short}</span>
          </div>
        </div>
      );
    }
    case "oh": {
      const tutor = !!d.any;
      const [a, b] = d.colours ?? [];
      return (
        <div className={`face oh ${tutor ? "tutor" : ""}`} style={a ? ({ "--a": COLOUR[a].hex, "--b": COLOUR[b].hex } as CSSProperties) : undefined}>
          <div className="band">
            <span>{tutor ? "Private Tutoring" : "Office Hours"}</span>
          </div>
          {val}
          <div className="icon">
            <OfficeIcon size={50} tutor={tutor} />
          </div>
          {!tutor && (
            <div className="tags">
              <span style={{ background: COLOUR[a].hex, color: COLOUR[a].ink }}>{COLOUR[a].short}</span>
              <span style={{ background: COLOUR[b].hex, color: COLOUR[b].ink }}>{COLOUR[b].short}</span>
            </div>
          )}
          <div className="rule">{ruleOf(d)}</div>
        </div>
      );
    }
    case "action":
      return (
        <div className={`face action a-${d.action}`} style={{ "--bg": ACTION_BG[d.action!] } as CSSProperties}>
          <div className="band">
            <span>Action</span>
          </div>
          {val}
          <div className="icon">
            <ActionIcon id={d.action!} size={54} />
          </div>
          <div className="name">{d.name}</div>
          <div className="rule">{ruleOf(d)}</div>
        </div>
      );
  }
}

export function CardBack() {
  return (
    <div className="face back">
      <CardBackArt />
      <div className="back-title">Red Bird Diaries</div>
    </div>
  );
}

export function Card({
  k,
  id,
  selected,
  dim,
  small,
  onClick,
  title,
  layout = true,
  className = "",
}: {
  k?: string | null;
  id?: string;
  selected?: boolean;
  dim?: boolean;
  small?: boolean;
  onClick?: () => void;
  title?: string;
  layout?: boolean;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      layout={layout}
      layoutId={layout && id ? id : undefined}
      className={`card ${small ? "small" : ""} ${selected ? "sel" : ""} ${dim ? "dim" : ""} ${onClick ? "tap" : ""} ${className}`}
      onClick={onClick}
      disabled={!onClick}
      title={title ?? (k && DEFS[k] ? DEFS[k].name : undefined)}
      initial={layout ? { opacity: 0, y: 30, scale: 0.8 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
      whileHover={onClick ? { y: -8 } : undefined}
    >
      {k ? <CardFace k={k} /> : <CardBack />}
    </motion.button>
  );
}
