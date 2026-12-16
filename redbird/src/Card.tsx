import { type MotionStyle, motion } from "framer-motion";
import { type CSSProperties, useState } from "react";
import { ActionIcon, CardBackArt, CreditScene, OfficeIcon, SubjectIcon } from "./art";
import { COLOUR, DEFS, type CardDef, type Colour } from "./engine/cards";

export const RULE: Record<string, string> = {
  A_transfer: "Take a completed course group from another player.",
  A_appeal: "Cancel any card played against you. Play it at any time.",
  A_snipe: "Take one course from another player's unfinished group.",
  A_adddrop: "Swap one of your unfinished courses for one of theirs.",
  A_fine: "Choose a player. They pay you 5 cr.",
  A_typhoon: "Every other player pays you 2 cr.",
  A_allnighter: "Draw 2 extra cards.",
  A_distinction: "Add to a completed group. Its fee rises by 3 cr.",
  A_deans: "Add to a group with a Distinction. Fee +4 cr more.",
  A_surge: "Play with Office Hours to double the fee.",
  A_priority: "Take one course from another player, even from a completed group.",
  A_clawback: "Take up to two cards of your choice from another player's bank.",
  A_raid: "Take every card from another player's hand.",
  A_pod: "Put on any of your groups, finished or not. Its fee rises by 2 cr.",
  OH_tutor: "One player of your choice pays you the fee of any of your groups.",
};
export function ruleOf(d: CardDef): string {
  if (RULE[d.key]) return RULE[d.key];
  if (d.kind === "oh") return `All players pay you the fee of one of your ${COLOUR[d.colours![0]].short} or ${COLOUR[d.colours![1]].short} groups.`;
  if (d.kind === "credit") return "Bank it. Credits pay your debts.";
  if (d.key === "X_free") return "Counts as any colour, beside at least one real course.";
  if (d.kind === "cross") return "Counts as either colour. Move it freely on your turn.";
  return "";
}

const ACTION_TINT: Record<string, string> = {
  transfer: "#5b3fa0",
  appeal: "#8a5a2b",
  snipe: "#1f6fb2",
  adddrop: "#237a4b",
  fine: "#b32a2a",
  typhoon: "#37414f",
  allnighter: "#2c3570",
  distinction: "#a67c1a",
  deans: "#1d3a8a",
  surge: "#b8392c",
  priority: "#a3264a",
  clawback: "#2f6b4f",
  raid: "#4a4f63",
  pod: "#1f6fb2",
};
const CREDIT_TINT: Record<number, [string, string]> = {
  1: ["#e6efe6", "#3f6b4f"],
  2: ["#e3edf5", "#2f5d86"],
  3: ["#efe6f2", "#6a3f7d"],
  4: ["#f5ebdd", "#8a5a24"],
  5: ["#f7e3e1", "#9b2f2a"],
  10: ["#f6efd2", "#8c6d12"],
};

const Badge = ({ v }: { v: number }) => (
  <div className="vb">
    <b>{v}</b>
    <i>cr</i>
  </div>
);

/** The little stack glyph used in fee tables: n cards fanned. */
const Stack = ({ n }: { n: number }) => (
  <span className="stk">
    <span className="stk-c" />
    {n > 1 && <span className="stk-c b" />}
    <em>{n}</em>
  </span>
);

function FeeTable({ c }: { c: Colour }) {
  const info = COLOUR[c];
  return (
    <div className="fees">
      <div className="fees-h">
        <span>(Courses in group)</span>
        <span>FEE</span>
      </div>
      {info.ladder.map((v, i) => (
        <div key={i} className="fee-row">
          <Stack n={i + 1} />
          <span className="dots" />
          {i + 1 === info.need && <span className="full">FULL SET</span>}
          <b>{v} cr</b>
        </div>
      ))}
    </div>
  );
}

const FeeLine = ({ c }: { c: Colour }) => (
  <div className="fee-line">
    {COLOUR[c].ladder.map((v, i) => (
      <span key={i} className={i + 1 === COLOUR[c].need ? "full" : ""}>
        <em>{i + 1}</em>
        {v}
      </span>
    ))}
  </div>
);

/** A card's face. The wrapper carries the card key so the table can preview it on hover. */
/** `as`: for a cross-listed card on the table, the colour it counts as; that side is shown upright. */
export function CardFace({ k, as }: { k: string; as?: Colour }) {
  return (
    <div className="kf" data-k={k || undefined}>
      <FaceInner k={k} as={as} />
    </div>
  );
}

function FaceInner({ k, as }: { k: string; as?: Colour }) {
  const d = DEFS[k];
  if (!d) return <CardBack />;
  switch (d.kind) {
    case "credit": {
      const [bg, ink] = CREDIT_TINT[d.value] ?? CREDIT_TINT[1];
      return (
        <div className="face credit" style={{ "--bg": bg, "--ink2": ink } as CSSProperties}>
          <div className="guilloche" />
          <span className="corner tl">{d.value}</span>
          <span className="corner br">{d.value}</span>
          <div className="ring">
            <b>{d.value}</b>
            <i>CREDITS</i>
          </div>
          <div className="cscene">
            <CreditScene value={d.value} size={28} />
          </div>
          <div className="cname">{d.name}</div>
          <div className="cfoot">TRANSCRIPT CREDIT · NON-TRANSFERABLE</div>
        </div>
      );
    }
    case "course": {
      const c = d.colours![0];
      return (
        <div className="face prop" style={{ "--c": COLOUR[c].hex, "--tx": COLOUR[c].ink } as CSSProperties}>
          <Badge v={d.value} />
          <div className="band">
            <span className="code">{d.code}</span>
            <span className="title">{d.name}</span>
          </div>
          <FeeTable c={c} />
          <div className="pfoot">
            <SubjectIcon colour={c} size={14} />
            <span>{COLOUR[c].name}</span>
          </div>
        </div>
      );
    }
    case "cross": {
      if (d.any)
        return (
          <div className="face prop wild-any">
            <Badge v={d.value} />
            <div className="band rainbow">
              <span className="code">ANY COLOUR</span>
              <span className="title">{d.name}</span>
            </div>
            <div className="any-body">
              <div className="any-stamp">ANYTHING COUNTS</div>
              <p>{ruleOf(d)}</p>
            </div>
          </div>
        );
      // Turned around so the colour it counts as reads the right way up.
      const [a, b] = as && as === d.colours![1] ? [d.colours![1], d.colours![0]] : d.colours!;
      return (
        <div className="face prop wild" style={{ "--a": COLOUR[a].hex, "--b": COLOUR[b].hex, "--ta": COLOUR[a].ink, "--tb": COLOUR[b].ink } as CSSProperties}>
          <Badge v={d.value} />
          <div className="band a">
            <span className="code">{d.code} · CROSS-LISTED</span>
            <span className="title">{d.name}</span>
          </div>
          <div className="half">
            <span className="hl">{COLOUR[a].short}</span>
            <FeeLine c={a} />
          </div>
          <div className="flip">⇅</div>
          <div className="half rot">
            <span className="hl">{COLOUR[b].short}</span>
            <FeeLine c={b} />
          </div>
          <div className="band b rot">
            <span className="title">{d.name}</span>
          </div>
        </div>
      );
    }
    case "oh": {
      const tutor = !!d.any;
      const [a, b] = d.colours ?? [];
      return (
        <div className={`face act oh ${tutor ? "tutor" : ""}`} style={a ? ({ "--a": COLOUR[a].hex, "--b": COLOUR[b].hex } as CSSProperties) : undefined}>
          <Badge v={d.value} />
          <div className="kind">{tutor ? "Office Hours card" : "Office Hours card"}</div>
          <div className="ico">
            <OfficeIcon size={30} tutor={tutor} />
          </div>
          <div className="aname">{tutor ? "Private Tutoring" : "Office Hours"}</div>
          {!tutor && (
            <div className="tags">
              <span style={{ background: COLOUR[a].hex, color: COLOUR[a].ink }}>{COLOUR[a].short}</span>
              <span style={{ background: COLOUR[b].hex, color: COLOUR[b].ink }}>{COLOUR[b].short}</span>
            </div>
          )}
          <p className="rule">{ruleOf(d)}</p>
        </div>
      );
    }
    case "action":
      return (
        <div className={`face act a-${d.action}`} style={{ "--t": ACTION_TINT[d.action!] } as CSSProperties}>
          <Badge v={d.value} />
          <div className="kind">{d.copies === 0 ? "No Mercy action" : "Action card"}</div>
          <div className="ico">
            <ActionIcon id={d.action!} size={30} />
          </div>
          <div className="aname">{d.name}</div>
          <p className="rule">{ruleOf(d)}</p>
        </div>
      );
  }
}

export function CardBack() {
  return (
    <div className="face back">
      <CardBackArt />
    </div>
  );
}

/** Cards dropped by hand land where they were dropped: they skip the flight from the hand. */
const grounded = new Map<string, number>();
export function holdFlight(id: string) {
  grounded.set(id, Date.now());
  if (grounded.size > 40) for (const [k, t] of grounded) if (Date.now() - t > 3000) grounded.delete(k);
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
  style,
  as,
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
  style?: CSSProperties;
  as?: Colour;
}) {
  const [flies] = useState(() => !(id && Date.now() - (grounded.get(id) ?? 0) < 2000));
  return (
    <motion.button
      type="button"
      layout={layout}
      layoutId={layout && id && flies ? id : undefined}
      className={`card ${small ? "small" : ""} ${selected ? "sel" : ""} ${dim ? "dim" : ""} ${onClick ? "tap" : ""} ${className}`}
      onClick={onClick}
      disabled={!onClick}
      title={title}
      aria-label={k && DEFS[k] ? `${DEFS[k].code ? DEFS[k].code + " " : ""}${DEFS[k].name}` : undefined}
      initial={layout ? { opacity: 0, y: 24 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      style={style as MotionStyle}
    >
      {k ? <CardFace k={k} as={as} /> : <CardBack />}
    </motion.button>
  );
}
