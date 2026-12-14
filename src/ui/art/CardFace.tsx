// A complete card, drawn as a single crisp SVG (scales to any size).
import { memo, useId } from "react";
import { type Card, kindOf, rankLabel, tierOf, unitName } from "../../engine/cards";
import { basePower, type Ruleset } from "../../engine/rules";
import { EmblemPaths } from "./Emblems";
import { Archer, Infantry, King, Knight, Medic, Queen, Scorched, Spy } from "./Figures";
import { INK, SUIT_THEME } from "./palette";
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

function Figure({ card }: { card: Card }) {
  const suit = card.suit ?? "X";
  switch (kindOf(card)) {
    case "joker": return <Scorched suit="X" />;
    case "ace": return <Spy suit={suit} />;
    case "royal":
      return card.rank === "K" ? <King suit={suit} /> : card.rank === "Q" ? <Queen suit={suit} /> : <Medic suit={suit} />;
    default: {
      const t = tierOf(card);
      return t === 1 ? <Infantry suit={suit} /> : t === 2 ? <Archer suit={suit} /> : <Knight suit={suit} />;
    }
  }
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
  const suit = card.suit ?? "X";
  const t = SUIT_THEME[suit];
  const k = kindOf(card);
  const royal = k === "royal";
  const base = basePower(card, rules);
  const shown = power ?? base;
  const changed = shown !== base;
  const text = abilityText(card, rules);
  const lines = wrap(text, 30).slice(0, 4);
  const frameFill = t.main;

  return (
    <svg viewBox="0 0 250 350" className="card-svg" role="img" aria-label={`${unitName(card)} ${rankLabel(card.rank)}`}>
      <defs>
        <clipPath id={`arch-${uid}`}>
          <path d={ARCH} />
        </clipPath>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.sky[0]} />
          <stop offset="1" stopColor={t.sky[1]} />
        </linearGradient>
      </defs>
      {/* frame */}
      <rect x="0" y="0" width="250" height="350" rx="16" fill="#1a110b" />
      <rect x="5" y="5" width="240" height="340" rx="12" fill={frameFill} />
      <rect x="5" y="5" width="240" height="340" rx="12" fill="url(#hatch-light)" opacity="0.35" />
      {royal && <rect x="9" y="9" width="232" height="332" rx="10" fill="none" stroke="url(#gold-foil)" strokeWidth="5" />}
      {royal && <FrameFiligree />}
      <rect x="14" y="14" width="222" height="322" rx="8" fill="url(#parchment)" stroke={INK} strokeWidth="2" />
      {/* art window */}
      <g clipPath={`url(#arch-${uid})`}>
        <rect x="20" y="20" width="210" height="220" fill={`url(#sky-${uid})`} />
        {k === "joker" ? null : (
          <>
            <circle cx="176" cy="78" r="20" fill="#fff6d8" opacity="0.6" />
            <path d="M20 170 L60 128 L84 150 L120 112 L150 142 L178 120 L230 168 L230 240 L20 240 Z" fill={t.deep} opacity="0.18" />
            <path d="M60 128 L66 140 M120 112 L126 126 M178 120 L182 132" stroke={INK} strokeWidth="1" opacity="0.25" />
            <path d="M20 200 C70 186 170 186 230 202 L230 240 L20 240 Z" fill={t.deep} opacity="0.22" />
          </>
        )}
        <g transform="translate(30 34) scale(0.95)">
          <Figure card={card} />
        </g>
        <rect x="20" y="20" width="210" height="220" fill="url(#vignette)" />
      </g>
      <path d={ARCH} fill="none" stroke={INK} strokeWidth="5" />
      <path d={ARCH} fill="none" stroke={royal ? "#f3dc93" : t.light} strokeWidth="1.6" />
      {/* name ribbon */}
      <g>
        <path d="M24 232 L226 232 L234 246 L226 260 L24 260 L16 246 Z" fill={t.deep} stroke={INK} strokeWidth="2" />
        <path d="M30 236 L220 236" stroke={t.light} strokeWidth="0.8" opacity="0.6" />
        <text x="125" y="252" textAnchor="middle" className="card-title" fill="#f6ead0">
          {unitName(card)}
        </text>
      </g>
      {!compact && (
        <text x="125" y={282 - (lines.length > 3 ? 6 : 0)} textAnchor="middle" className="card-text" fill={INK}>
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
              <EmblemPaths suit="C" fill={SUIT_THEME.C.main} light={SUIT_THEME.C.light} />
            </g>
          </g>
        </g>
      )}
      {conscript && (
        <g transform="translate(50 204)">
          <circle r="16" fill="#3a140a" stroke="#f0a03a" strokeWidth="2" />
          <g transform="scale(0.24)">
            <EmblemPaths suit="X" fill={SUIT_THEME.X.main} light={SUIT_THEME.X.light} />
          </g>
        </g>
      )}
    </svg>
  );
});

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

export const CardBack = memo(function CardBack({ tint = "#6e1b1d" }: { tint?: string }) {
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
});
