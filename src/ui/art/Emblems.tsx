// Engraved suit emblems — drawn in a 100×100 box centred on (0,0).
import type { Suit } from "../../engine/cards";
import { SUIT_THEME, INK } from "./palette";

export function SuitEmblem({ suit, size = 24, mono = false, stroke = INK }: { suit: Suit | "X"; size?: number; mono?: boolean; stroke?: string }) {
  const t = SUIT_THEME[suit];
  const fill = mono ? stroke : t.main;
  const light = mono ? "none" : t.light;
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden style={{ overflow: "visible", display: "block" }}>
      <EmblemPaths suit={suit} fill={fill} light={light} stroke={stroke} />
    </svg>
  );
}

export function EmblemPaths({ suit, fill, light, stroke = INK }: { suit: Suit | "X"; fill: string; light: string; stroke?: string }) {
  const sw = 3.2;
  switch (suit) {
    case "O": {
      const rays = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const r1 = 22, r2 = i % 2 ? 30 : 34;
        return <line key={i} x1={Math.cos(a) * r1} y1={Math.sin(a) * r1} x2={Math.cos(a) * r2} y2={Math.sin(a) * r2} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />;
      });
      return (
        <g>
          <circle r={44} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle r={37} fill="none" stroke={stroke} strokeWidth={1.6} strokeDasharray="1.5 3.5" />
          <circle r={19} fill={light} stroke={stroke} strokeWidth={sw} />
          {rays}
          <circle r={9} fill={fill} stroke={stroke} strokeWidth={2} />
          <path d="M-26 -30 A40 40 0 0 1 14 -40" fill="none" stroke={light} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
        </g>
      );
    }
    case "C":
      return (
        <g strokeLinejoin="round">
          <path d="M-34 -40 L34 -40 C34 -8 20 6 0 8 C-20 6 -34 -8 -34 -40 Z" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d="M-28 -32 L28 -32" stroke={light} strokeWidth={3} strokeLinecap="round" />
          <path d="M-22 -24 C-20 -10 -12 -4 -2 -2" fill="none" stroke={light} strokeWidth={2.5} strokeLinecap="round" opacity={0.9} />
          <rect x={-6} y={8} width={12} height={16} fill={fill} stroke={stroke} strokeWidth={sw} />
          <ellipse cx={0} cy={18} rx={11} ry={5} fill={light} stroke={stroke} strokeWidth={2.4} />
          <path d="M-26 44 C-22 32 -10 26 0 26 C10 26 22 32 26 44 Z" fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={0} cy={-18} r={4} fill={light} stroke={stroke} strokeWidth={1.6} />
        </g>
      );
    case "L":
      return (
        <g strokeLinejoin="round">
          <path d="M0 -26 C-14 -36 -34 -36 -46 -30 L-46 32 C-34 26 -14 26 0 36 Z" fill={light} stroke={stroke} strokeWidth={sw} />
          <path d="M0 -26 C14 -36 34 -36 46 -30 L46 32 C34 26 14 26 0 36 Z" fill={light} stroke={stroke} strokeWidth={sw} />
          {[-18, -9, 0, 9].map((y) => (
            <g key={y}>
              <path d={`M-38 ${y - 6} C-28 ${y - 10} -14 ${y - 10} -6 ${y - 4}`} fill="none" stroke={stroke} strokeWidth={1.4} opacity={0.75} />
              <path d={`M38 ${y - 6} C28 ${y - 10} 14 ${y - 10} 6 ${y - 4}`} fill="none" stroke={stroke} strokeWidth={1.4} opacity={0.75} />
            </g>
          ))}
          <path d="M-46 32 C-34 26 -14 26 0 36 C14 26 34 26 46 32 L46 40 C34 34 14 34 0 44 C-14 34 -34 34 -46 40 Z" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d="M10 -30 L10 18 L16 12 L22 18 L22 -33" fill={fill} stroke={stroke} strokeWidth={2.2} />
        </g>
      );
    case "B":
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M-30 40 C-34 34 -30 26 -24 22 L14 -30 C16 -40 26 -48 36 -42 C46 -36 44 -22 34 -18 L-6 34 C-10 42 -22 46 -30 40 Z" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d="M-20 30 L22 -26" stroke={light} strokeWidth={3} opacity={0.7} />
          {[[-8, 16], [8, -6], [24, -28]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx={5} ry={3.4} transform={`rotate(-50 ${x} ${y})`} fill={light} stroke={stroke} strokeWidth={1.8} />
          ))}
          <path d="M-36 -6 C-30 -18 -18 -20 -10 -14 C-18 -10 -26 -6 -36 -6 Z" fill={light} stroke={stroke} strokeWidth={1.8} />
          <path d="M-10 -14 L-2 -6" stroke={stroke} strokeWidth={1.8} />
        </g>
      );
    case "X":
      return (
        <g strokeLinejoin="round">
          <path d="M0 -46 C10 -30 30 -20 22 4 C34 -4 36 -14 34 -22 C46 -4 44 26 22 40 C8 48 -8 48 -22 40 C-44 26 -46 -4 -32 -20 C-32 -8 -26 0 -20 2 C-28 -20 -10 -30 0 -46 Z" fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d="M0 -8 C6 2 14 10 10 24 C6 34 -6 34 -10 24 C-14 12 -4 6 0 -8 Z" fill={light} stroke={stroke} strokeWidth={2.2} />
        </g>
      );
  }
}
