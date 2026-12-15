// A complete card, drawn as a single crisp SVG (scales to any size).
import { memo, useId } from "react";
import { type Card, kindOf, rankLabel } from "../../engine/cards";
import { basePower, type Ruleset } from "../../engine/rules";
import { EmblemPaths } from "./Emblems";
import { INK } from "./palette";
import { FigureFor, themeOf, unitTitle, useCardSet } from "./sets";
import { abilityText } from "../text";

export interface CardFaceProps {
  card: Card;
  rules: Ruleset;
  power?: number;
  stunned?: boolean;
  prot?: boolean;
  blessed?: boolean;
  conscript?: boolean;
  compact?: boolean;
}

function wrap(text: string, max: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max) {
      if (cur) lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

const ARCH = "M30 226 V108 Q30 32 125 32 Q220 32 220 108 V226 Z";

export const CardFace = memo(function CardFace({ card, rules, power, stunned, prot, blessed, conscript, compact }: CardFaceProps) {
  const uid = useId().replace(/:/g, "");
  const set = useCardSet();
  const ph = set === "kapuluan";
  const suit = card.suit ?? "X";
  const t = themeOf(set, suit);
  const ink = ph ? "#33200f" : INK;
  const k = kindOf(card);
  const royal = k === "royal";
  const base = basePower(card, rules);
  const shown = power ?? base;
  const changed = shown !== base;
  const text = abilityText(card, rules);
  const lines = wrap(text, 30).slice(0, 4);
  const frameFill = t.main;

  return (
    <svg viewBox="0 0 250 350" className="card-svg" role="img" aria-label={`${unitTitle(card, set)} ${rankLabel(card.rank)}`}>
      <defs>
        <clipPath id={`arch-${uid}`}>
          <path d={ARCH} />
        </clipPath>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.sky[0]} />
          <stop offset="1" stopColor={t.sky[1]} />
        </linearGradient>
        {ph && (
          <pattern id={`banig-${uid}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="14" height="14" fill={t.main} />
            <rect width="7" height="7" fill={t.deep} />
            <rect x="7" y="7" width="7" height="7" fill={t.light} opacity="0.55" />
          </pattern>
        )}
      </defs>
      {/* frame */}
      <rect x="0" y="0" width="250" height="350" rx="16" fill="#1a110b" />
      {ph ? (
        <>
          <rect x="5" y="5" width="240" height="340" rx="12" fill="url(#parchment)" />
          <rect x="5" y="5" width="240" height="340" rx="12" fill="#a87a44" opacity="0.22" />
          <rect x="9.5" y="9.5" width="231" height="331" rx="9" fill="none" stroke={`url(#banig-${uid})`} strokeWidth="7" />
          <rect x="9.5" y="9.5" width="231" height="331" rx="9" fill="none" stroke={t.deep} strokeWidth="7" opacity="0.35" />
          <rect x="5.6" y="5.6" width="238.8" height="338.8" rx="11.5" fill="none" stroke={ink} strokeWidth="0.8" />
          <rect x="13.4" y="13.4" width="223.2" height="323.2" rx="7.6" fill="none" stroke={ink} strokeWidth="0.8" />
        </>
      ) : (
        <>
          <rect x="5" y="5" width="240" height="340" rx="12" fill={frameFill} />
          <rect x="5" y="5" width="240" height="340" rx="12" fill="url(#hatch-light)" opacity={0.35} />
        </>
      )}
      {royal && <rect x="9" y="9" width="232" height="332" rx="10" fill="none" stroke="url(#gold-foil)" strokeWidth="5" />}
      {royal && <FrameFiligree />}
      <rect x="14" y="14" width="222" height="322" rx="8" fill="url(#parchment)" stroke={ink} strokeWidth={ph ? 1 : 2} />
      {ph && <rect x="14" y="14" width="222" height="322" rx="8" fill="#b88a4a" opacity="0.14" />}
      {/* art window */}
      <g clipPath={`url(#arch-${uid})`}>
        <rect x="20" y="20" width="210" height="220" fill={`url(#sky-${uid})`} />
        {ph ? (
          <Landscape ink={ink} deep={t.deep} fire={k === "joker"} seed={card.id.charCodeAt(1) + card.id.length} />
        ) : k === "joker" ? null : (
          <>
            <circle cx="176" cy="78" r="20" fill="#fff6d8" opacity="0.6" />
            <path d="M20 170 L60 128 L84 150 L120 112 L150 142 L178 120 L230 168 L230 240 L20 240 Z" fill={t.deep} opacity="0.18" />
            <path d="M60 128 L66 140 M120 112 L126 126 M178 120 L182 132" stroke={INK} strokeWidth="1" opacity="0.25" />
            <path d="M20 200 C70 186 170 186 230 202 L230 240 L20 240 Z" fill={t.deep} opacity="0.22" />
          </>
        )}
        <g transform="translate(30 34) scale(0.95)" filter={ph && !compact ? "url(#plate)" : undefined}>
          <FigureFor card={card} set={set} />
        </g>
        {ph && <rect x="20" y="20" width="210" height="220" fill="#c9a46c" opacity="0.16" style={{ mixBlendMode: "multiply" }} />}
        {ph && <rect x="20" y="20" width="210" height="220" fill="url(#speckle)" opacity="0.35" />}
        <rect x="20" y="20" width="210" height="220" fill="url(#vignette)" />
      </g>
      {ph ? (
        <>
          <path d={ARCH} fill="none" stroke={ink} strokeWidth="2.4" />
          <path d="M25 226 V108 Q25 27 125 27 Q225 27 225 108 V226" fill="none" stroke={ink} strokeWidth="0.7" />
          <path d="M27.5 226 V108 Q27.5 29.5 125 29.5 Q222.5 29.5 222.5 108 V226" fill="none" stroke={royal ? "#caa04a" : t.main} strokeWidth="2.6" opacity="0.8" />
        </>
      ) : (
        <>
          <path d={ARCH} fill="none" stroke={ink} strokeWidth="5" />
          <path d={ARCH} fill="none" stroke={royal ? "#f3dc93" : t.light} strokeWidth="1.6" />
        </>
      )}
      {/* name ribbon */}
      <g>
        <path d="M24 232 L226 232 L234 246 L226 260 L24 260 L16 246 Z" fill={t.deep} stroke={INK} strokeWidth="2" />
        <path d="M30 236 L220 236" stroke={t.light} strokeWidth="0.8" opacity="0.6" />
        <text x="125" y="252" textAnchor="middle" className="card-title" fill="#f6ead0">
          {unitTitle(card, set)}
        </text>
      </g>
      {!compact && (
        <text x="125" y={282 - (lines.length > 3 ? 6 : 0)} textAnchor="middle" className="card-text" fill={ink}>
          {lines.map((l, i) => (
            <tspan key={i} x="125" dy={i === 0 ? 0 : 15}>
              {l}
            </tspan>
          ))}
        </text>
      )}
      {compact && (
        <g transform="translate(125 300) scale(0.5)">
          <EmblemPaths suit={suit} fill={t.main} light={t.light} />
        </g>
      )}
      {/* rank medallion */}
      <g transform="translate(206 44)">
        <circle r="26" fill={royal ? "url(#gold-foil)" : "#f4e8cc"} stroke={INK} strokeWidth="2.5" />
        <circle r="21" fill="none" stroke={INK} strokeWidth="0.8" strokeDasharray="2 3" />
        <text y="9" textAnchor="middle" className="card-rank" fill={suit === "X" ? "#7a1d1a" : t.deep}>
          {rankLabel(card.rank)}
        </text>
      </g>
      {suit !== "X" && (
        <g transform="translate(206 88) scale(0.26)">
          <EmblemPaths suit={suit} fill={t.main} light={t.light} />
        </g>
      )}
      {/* power shield */}
      <g transform="translate(16 12)">
        <path d="M2 2 H58 V36 C58 54 44 64 30 70 C16 64 2 54 2 36 Z" fill={INK} />
        <path
          d="M6 6 H54 V36 C54 51 42 59 30 65 C18 59 6 51 6 36 Z"
          fill={stunned ? "#8d8f91" : blessed ? "url(#gold-foil)" : royal ? "url(#gold-foil)" : "#f4e8cc"}
          stroke={blessed ? "#fff3b0" : "none"}
          strokeWidth="2"
        />
        <text x="30" y="46" textAnchor="middle" className="card-power" fill={stunned ? "#3b0d0d" : changed && shown > base ? "#1f5a1f" : INK}>
          {shown}
        </text>
      </g>
      {/* states */}
      {stunned && (
        <g>
          <rect x="14" y="14" width="222" height="322" rx="8" fill="#3c3f44" opacity="0.35" />
          <path d="M60 40 L88 96 L72 108 L104 170 L90 178 L118 232" fill="none" stroke="#1a1a1a" strokeWidth="4" />
          <path d="M60 40 L88 96 L72 108 L104 170 L90 178 L118 232" fill="none" stroke="#e8e8e8" strokeWidth="1.2" />
        </g>
      )}
      {prot && (
        <g>
          <rect x="9" y="9" width="232" height="332" rx="11" fill="none" stroke="#ffe9a0" strokeWidth="4" opacity="0.95" />
          <g transform="translate(200 202)">
            <path d="M0 -22 L18 -14 V2 C18 14 8 20 0 24 C-8 20 -18 14 -18 2 V-14 Z" fill="url(#gold-foil)" stroke={INK} strokeWidth="2" />
            <g transform="scale(0.2) translate(0 2)">
              <EmblemPaths suit="C" fill={themeOf(set, "C").main} light={themeOf(set, "C").light} />
            </g>
          </g>
        </g>
      )}
      {conscript && (
        <g transform="translate(50 204)">
          <circle r="16" fill="#3a140a" stroke="#f0a03a" strokeWidth="2" />
          <g transform="scale(0.24)">
            <EmblemPaths suit="X" fill={themeOf(set, "X").main} light={themeOf(set, "X").light} />
          </g>
        </g>
      )}
    </svg>
  );
});

/** A coastal landscape in the manner of an old engraving: lined sky, a far
 * volcano after Mayon, the sea, and palms upon the shore. */
function Landscape({ ink, deep, fire, seed }: { ink: string; deep: string; fire: boolean; seed: number }) {
  const flip = seed % 2 === 0;
  return (
    <g>
      <rect x="20" y="20" width="210" height="140" fill="url(#engr-h)" opacity={fire ? 0.35 : 0.5} mask="url(#sky-mask)" />
      {!fire && (
        <g transform={flip ? "translate(250 0) scale(-1 1)" : undefined}>
          {/* clouds */}
          <path d="M40 70 C44 62 56 62 60 68 C64 62 76 64 76 72 C70 74 46 74 40 70 Z" fill="#f6ecd4" stroke={ink} strokeWidth="0.5" opacity="0.8" />
          {/* the far volcano */}
          <path d="M120 152 C140 140 160 104 176 88 C180 84 184 84 188 88 C204 104 220 138 240 150 Z" fill="#a9a892" opacity="0.55" />
          <path d="M176 88 C170 100 164 116 156 130 M182 88 C184 104 190 120 198 134 M178 90 C176 108 176 124 174 140" stroke={ink} strokeWidth="0.45" fill="none" opacity="0.4" />
          <path d="M180 84 C176 74 186 68 182 58 C180 52 186 48 190 44" stroke={ink} strokeWidth="0.6" fill="none" opacity="0.35" />
          {/* far hills */}
          <path d="M20 154 C40 140 60 138 80 146 C96 140 108 144 120 152 Z" fill="#8f9478" opacity="0.5" />
          <path d="M24 150 L76 150 M30 146 L68 146 M86 150 L112 150" stroke={ink} strokeWidth="0.4" opacity="0.35" />
        </g>
      )}
      {/* the sea */}
      <rect x="20" y="152" width="210" height="30" fill={fire ? "#5a2a12" : "#7f8f8a"} opacity={fire ? 0.35 : 0.42} />
      <rect x="20" y="152" width="210" height="30" fill="url(#engr-h)" opacity="0.55" />
      <path d="M40 160 C48 158 56 158 64 160 M120 166 C130 164 140 164 150 166 M170 158 C176 157 182 157 188 158" stroke="#f6ecd4" strokeWidth="0.8" fill="none" opacity="0.7" />
      {/* an outrigger upon the water */}
      {!fire && (
        <g transform={`translate(${flip ? 52 : 186} 160) scale(${flip ? 1 : -1} 1)`} opacity="0.75">
          <path d="M-9 0 C-4 2 4 2 9 0 L7 2.4 L-7 2.4 Z" fill={ink} />
          <path d="M-10 4 L10 4 M-6 0 L-6 4 M6 0 L6 4" stroke={ink} strokeWidth="0.5" />
          <path d="M0 0 L0 -12 L7 -2 Z" fill="#e7dcc0" stroke={ink} strokeWidth="0.5" />
        </g>
      )}
      {/* the shore */}
      <path d="M20 182 C60 176 120 178 160 176 C190 175 214 178 230 176 L230 240 L20 240 Z" fill={deep} opacity="0.22" />
      <path d="M20 182 C60 176 120 178 160 176 C190 175 214 178 230 176" stroke={ink} strokeWidth="0.7" fill="none" opacity="0.6" />
      <rect x="20" y="186" width="210" height="54" fill="url(#engr-d)" opacity="0.25" />
      {/* palms */}
      {!fire && [{ x: flip ? 206 : 40, s: flip ? -1 : 1 }].map(({ x, s }) => (
        <g key={x} opacity="0.85">
          <path d={`M${x} 184 C${x + 2 * s} 160 ${x - 2 * s} 132 ${x + 8 * s} 108`} fill="none" stroke={ink} strokeWidth="2.6" />
          <path d={`M${x} 184 C${x + 2 * s} 160 ${x - 2 * s} 132 ${x + 8 * s} 108`} fill="none" stroke="#8a6a44" strokeWidth="1.4" />
          {[-150, -115, -70, -35, 0, 25].map((a, i) => {
            const r = (a * Math.PI) / 180;
            const ex = x + 8 * s + Math.cos(r) * 22 * s;
            const ey = 108 + Math.sin(r) * 10 + 8;
            return <path key={i} d={`M${x + 8 * s} 108 Q${x + 8 * s + Math.cos(r) * 12 * s} ${108 + Math.sin(r) * 12 - 4} ${ex} ${ey}`} fill="none" stroke="#3e4a22" strokeWidth="1.3" />;
          })}
        </g>
      ))}
      {/* foxing on the plate */}
      <circle cx={60 + (seed * 37) % 120} cy={40 + (seed * 53) % 60} r="9" fill="url(#fox)" />
      <circle cx={40 + (seed * 71) % 160} cy={170 + (seed * 13) % 40} r="6" fill="url(#fox)" />
    </g>
  );
}

function FrameFiligree() {
  const corner = "M0 0 C10 2 16 8 18 18 M0 0 C2 10 8 16 18 18 M6 6 L12 12";
  return (
    <g stroke={INK} strokeWidth="1.4" fill="none" opacity="0.7">
      <path d={corner} transform="translate(9 9)" />
      <path d={corner} transform="translate(241 9) scale(-1 1)" />
      <path d={corner} transform="translate(9 341) scale(1 -1)" />
      <path d={corner} transform="translate(241 341) scale(-1 -1)" />
    </g>
  );
}

export const CardBack = memo(function CardBack({ tint }: { tint?: string }) {
  const set = useCardSet();
  return set === "kapuluan" ? <BackPH tint={tint ?? "#7a2a1c"} /> : <BackEU tint={tint ?? "#6e1b1d"} />;
});

function BackPH({ tint }: { tint: string }) {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const b1 = a - 0.16;
    const b2 = a + 0.16;
    return `M${125 + Math.cos(b1) * 30} ${175 + Math.sin(b1) * 30} L${125 + Math.cos(a) * 66} ${175 + Math.sin(a) * 66} L${125 + Math.cos(b2) * 30} ${175 + Math.sin(b2) * 30} Z`;
  }).join(" ");
  return (
    <svg viewBox="0 0 250 350" className="card-svg" aria-label="Card back">
      <defs>
        <pattern id="banig-back" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="16" height="16" fill={tint} />
          <rect width="8" height="8" fill="#4a170f" />
          <rect x="8" y="8" width="8" height="8" fill="#c8913c" opacity="0.55" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="250" height="350" rx="16" fill="#1e120a" />
      <rect x="5" y="5" width="240" height="340" rx="12" fill="url(#banig-back)" />
      <rect x="18" y="18" width="214" height="314" rx="8" fill="#ead9b0" stroke="#33200f" strokeWidth="2.5" filter="url(#rough)" />
      <rect x="18" y="18" width="214" height="314" rx="8" fill="url(#speckle)" opacity="0.6" />
      <rect x="26" y="26" width="198" height="298" rx="6" fill="none" stroke={tint} strokeWidth="1.4" strokeDasharray="5 3" />
      <g filter="url(#rough)">
        <path d={rays} fill="#c8913c" stroke="#33200f" strokeWidth="2" />
        <circle cx="125" cy="175" r="28" fill={tint} stroke="#33200f" strokeWidth="2.5" />
        <circle cx="125" cy="175" r="20" fill="none" stroke="#ead9b0" strokeWidth="1.2" />
      </g>
      <text x="125" y="188" textAnchor="middle" className="card-rank" fill="#ead9b0" style={{ fontSize: 36 }}>
        A
      </text>
      {[
        [125, 60, "O"],
        [125, 290, "B"],
        [56, 175, "C"],
        [194, 175, "L"],
      ].map(([x, y, s]) => (
        <g key={s as string} transform={`translate(${x} ${y}) scale(0.24)`}>
          <EmblemPaths suit={s as "O"} fill={tint} light="#ead9b0" stroke="#33200f" />
        </g>
      ))}
    </svg>
  );
}

function BackEU({ tint }: { tint: string }) {
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const r = i % 2 ? 46 : 70;
    return `${125 + Math.cos(a) * r},${175 + Math.sin(a) * r}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 250 350" className="card-svg" aria-label="Card back">
      <rect x="0" y="0" width="250" height="350" rx="16" fill="#1a110b" />
      <rect x="5" y="5" width="240" height="340" rx="12" fill={tint} />
      <rect x="5" y="5" width="240" height="340" rx="12" fill="url(#cross)" opacity="0.18" />
      <rect x="16" y="16" width="218" height="318" rx="8" fill="none" stroke="url(#gold-foil)" strokeWidth="3" />
      <rect x="24" y="24" width="202" height="302" rx="6" fill="none" stroke="#e8c878" strokeWidth="1" strokeDasharray="3 4" />
      <polygon points={rays} fill="url(#gold-foil)" stroke={INK} strokeWidth="2" />
      <circle cx="125" cy="175" r="34" fill={tint} stroke="url(#gold-foil)" strokeWidth="3" />
      <text x="125" y="190" textAnchor="middle" className="card-rank" fill="#f3dc93" style={{ fontSize: 44 }}>
        A
      </text>
      {[
        [125, 52, "O"],
        [125, 298, "B"],
        [52, 175, "C"],
        [198, 175, "L"],
      ].map(([x, y, s]) => (
        <g key={s as string} transform={`translate(${x} ${y}) scale(0.26)`}>
          <EmblemPaths suit={s as "O"} fill="#d4a948" light="#f8e7a6" />
        </g>
      ))}
    </svg>
  );
}
