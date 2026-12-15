// ─────────────────────────────────────────────────────────────────────────────
//  The look of Red Bird Diaries: chunky board-game icons with thick outlines,
//  flat colour and one bright highlight, all drawn here as SVG.
// ─────────────────────────────────────────────────────────────────────────────
import type { ReactNode } from "react";
import type { ActionId, Colour } from "./engine/cards";

export const INK = "#1b1b2f";
const SW = 3;

type P = { size?: number; className?: string };
const Svg = ({ size = 48, className, children, vb = "0 0 64 64" }: P & { children: ReactNode; vb?: string }) => (
  <svg viewBox={vb} width={size} height={size} className={className} aria-hidden fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" strokeLinecap="round">
    {children}
  </svg>
);

// ── the red bird (original, geometric) ─────────────────────────────────────
export function RedBird({ size = 64, className, plinth = true }: P & { plinth?: boolean }) {
  return (
    <Svg size={size} className={className} vb="0 0 64 64">
      {plinth && <path d="M22 54h20l-2 6H24z" fill="#cfd6e4" />}
      {/* tail */}
      <path d="M14 40 L4 50 L18 46 Z" fill="#a8141c" />
      {/* body */}
      <path d="M14 40 L30 22 L44 30 L40 46 L24 50 Z" fill="#e0262f" />
      {/* wing */}
      <path d="M22 38 L36 28 L34 42 Z" fill="#a8141c" />
      {/* head */}
      <path d="M30 22 L38 10 L48 16 L44 30 Z" fill="#ff3b3f" />
      {/* beak */}
      <path d="M48 16 L60 18 L46 22 Z" fill="#f6c344" />
      <circle cx="42" cy="17" r="2" fill={INK} stroke="none" />
      {/* crest */}
      <path d="M38 10 L36 3 L42 8" fill="#ff3b3f" />
      {/* legs */}
      <path d="M30 49 L29 54 M36 47 L36 54" />
      <path d="M32 28 L36 25" stroke="#ff9a9c" strokeWidth="2" />
    </Svg>
  );
}

// ── subjects (one per colour) ──────────────────────────────────────────────
export function SubjectIcon({ colour, size = 40 }: { colour: Colour; size?: number }) {
  switch (colour) {
    case "brown": // scroll
      return (
        <Svg size={size}>
          <path d="M16 14h30a6 6 0 0 1 0 12H22v24a6 6 0 0 1-12 0V20a6 6 0 0 1 6-6z" fill="#f3dcb4" />
          <path d="M22 26h28v22a6 6 0 0 1-6 6H16" fill="#f3dcb4" />
          <path d="M28 34h16M28 42h12" />
        </Svg>
      );
    case "lightblue": // speech bubbles
      return (
        <Svg size={size}>
          <path d="M8 12h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-8 8v-8H8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z" fill="#fff" />
          <path d="M48 24h8a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h-4v8l-8-8H32a4 4 0 0 1-4-4v-2" fill="#bfe6fa" />
          <path d="M14 22h20M14 28h12" />
        </Svg>
      );
    case "pink": // people
      return (
        <Svg size={size}>
          <circle cx="22" cy="22" r="8" fill="#ffd1e6" />
          <circle cx="44" cy="22" r="8" fill="#ffd1e6" />
          <path d="M8 52c0-10 6-16 14-16s14 6 14 16z" fill="#e978b4" />
          <path d="M30 52c0-10 6-16 14-16s14 6 14 16z" fill="#f6a8cf" />
        </Svg>
      );
    case "orange": // DNA
      return (
        <Svg size={size}>
          <path d="M20 6c0 14 24 18 24 32S20 44 20 58" stroke={INK} strokeWidth="7" />
          <path d="M44 6c0 14-24 18-24 32s24 6 24 20" stroke={INK} strokeWidth="7" />
          <path d="M20 6c0 14 24 18 24 32S20 44 20 58" stroke="#f39a35" strokeWidth="3.5" />
          <path d="M44 6c0 14-24 18-24 32s24 6 24 20" stroke="#ffd29b" strokeWidth="3.5" />
          <path d="M24 14h16M25 50h14M27 28h10" />
        </Svg>
      );
    case "black": // flask
      return (
        <Svg size={size}>
          <path d="M26 6h12M28 6v16L12 50a5 5 0 0 0 4 8h32a5 5 0 0 0 4-8L36 22V6" fill="#fff" />
          <path d="M18 40h28l6 10a5 5 0 0 1-4 8H16a5 5 0 0 1-4-8z" fill="#5ce0b8" />
          <circle cx="28" cy="48" r="2.5" fill="#fff" />
          <circle cx="36" cy="44" r="1.8" fill="#fff" />
        </Svg>
      );
    case "palegreen": // magnifier
      return (
        <Svg size={size}>
          <circle cx="26" cy="26" r="16" fill="#e6f6d3" />
          <path d="M38 38l16 16" strokeWidth="8" />
          <path d="M38 38l16 16" stroke="#b9dc8f" strokeWidth="3" />
          <path d="M18 22a9 9 0 0 1 8-6" stroke="#fff" strokeWidth="3" />
        </Svg>
      );
    case "red": // gear
      return (
        <Svg size={size}>
          <path
            d="M28 4h8l1 7 5 2 6-4 6 6-4 6 2 5 7 1v8l-7 1-2 5 4 6-6 6-6-4-5 2-1 7h-8l-1-7-5-2-6 4-6-6 4-6-2-5-7-1v-8l7-1 2-5-4-6 6-6 6 4 5-2z"
            fill="#ff6b5e"
          />
          <circle cx="32" cy="32" r="9" fill="#fff" />
        </Svg>
      );
    case "yellow": // candlesticks
      return (
        <Svg size={size}>
          <path d="M6 56h52" />
          <path d="M16 18v34M32 10v30M48 22v26" />
          <rect x="11" y="24" width="10" height="20" fill="#2f9a55" />
          <rect x="27" y="16" width="10" height="16" fill="#d8342c" />
          <rect x="43" y="28" width="10" height="14" fill="#2f9a55" />
        </Svg>
      );
    case "green": // sigma
      return (
        <Svg size={size}>
          <path d="M14 8h36v10h-6l-2-2H28l12 16-12 16h14l2-2h6v10H14v-6l14-18L14 14z" fill="#7fe0a0" />
        </Svg>
      );
    case "darkblue": // neural net
      return (
        <Svg size={size}>
          <path d="M12 16L32 12M12 16L32 32M12 32L32 12M12 32L32 32M12 48L32 32M12 48L32 52M12 32L32 52M32 12L52 24M32 32L52 24M32 32L52 42M32 52L52 42" strokeWidth="2" />
          {[16, 32, 48].map((y) => (
            <circle key={"a" + y} cx="12" cy={y} r="5" fill="#9fb4ff" />
          ))}
          {[12, 32, 52].map((y) => (
            <circle key={"b" + y} cx="32" cy={y} r="5" fill="#6d8bff" />
          ))}
          {[24, 42].map((y) => (
            <circle key={"c" + y} cx="52" cy={y} r="5" fill="#f6c344" />
          ))}
        </Svg>
      );
  }
}

// ── actions ────────────────────────────────────────────────────────────────
export function ActionIcon({ id, size = 56 }: { id: ActionId; size?: number }) {
  switch (id) {
    case "transfer": // registry stamp
      return (
        <Svg size={size}>
          <path d="M24 6h16v14l6 8H18l6-8z" fill="#c9a2ff" />
          <rect x="10" y="28" width="44" height="10" rx="3" fill="#8f5bdc" />
          <path d="M12 46h40" strokeDasharray="4 4" stroke="#8f5bdc" />
          <path d="M14 54h36l-6-5M50 54l-6 5" />
        </Svg>
      );
    case "appeal": // gavel
      return (
        <Svg size={size}>
          <rect x="22" y="8" width="26" height="14" rx="4" transform="rotate(35 35 15)" fill="#b0703c" />
          <path d="M30 26L12 50" strokeWidth="7" />
          <path d="M30 26L12 50" stroke="#e0a06a" strokeWidth="3" />
          <rect x="30" y="50" width="26" height="8" rx="2" fill="#7a4a24" />
          <path d="M40 40l4-4M48 42l4-2" stroke="#f6c344" />
        </Svg>
      );
    case "snipe": // chair with a hand grabbing it
      return (
        <Svg size={size}>
          <path d="M20 10h22v22H20z" fill="#5fb8ff" />
          <path d="M16 32h30v6H16z" fill="#2f86d6" />
          <path d="M20 38v18M42 38v18" />
          <path d="M44 22c6 0 12 2 14 6l-4 4c-4-3-8-4-10-4" fill="#ffd8b0" />
          <path d="M6 22l6-6M6 30h8" stroke="#d8342c" />
        </Svg>
      );
    case "adddrop": // crossing arrows
      return (
        <Svg size={size}>
          <path d="M8 18h30l-6-8M38 18l-6 8" stroke={INK} strokeWidth="9" />
          <path d="M8 18h30l-6-8M38 18l-6 8" stroke="#2f9a55" strokeWidth="4" />
          <path d="M56 46H26l6-8M26 46l6 8" stroke={INK} strokeWidth="9" />
          <path d="M56 46H26l6-8M26 46l6 8" stroke="#f39a35" strokeWidth="4" />
        </Svg>
      );
    case "fine": // book with a red tag
      return (
        <Svg size={size}>
          <path d="M10 12h30a6 6 0 0 1 6 6v36H16a6 6 0 0 1-6-6z" fill="#2f86d6" />
          <path d="M16 54a6 6 0 0 1 0-12h30" fill="#fff" />
          <path d="M20 20h18M20 28h12" stroke="#fff" />
          <path d="M42 8l16 6-4 10-14-4z" fill="#ff4a4a" />
          <circle cx="45" cy="13" r="2" fill="#fff" />
          <path d="M45 13L36 6" strokeWidth="2" />
        </Svg>
      );
    case "typhoon": // the No. 8 signal
      return (
        <Svg size={size}>
          <path d="M32 4v56" strokeWidth="4" />
          <path d="M32 8L52 40H12z" fill="#2b2d33" />
          <text x="32" y="36" textAnchor="middle" fontFamily="Lilita One, system-ui" fontSize="18" fill="#f6c344" stroke="none">8</text>
          <path d="M4 50c6-4 10 4 16 0M44 52c6-4 10 4 16 0" stroke="#5fb8ff" />
        </Svg>
      );
    case "allnighter": // coffee and laptop under a moon
      return (
        <Svg size={size}>
          <path d="M44 6a10 10 0 1 0 12 12A8 8 0 0 1 44 6z" fill="#f6c344" />
          <rect x="6" y="26" width="30" height="20" rx="2" fill="#9fb4ff" />
          <path d="M2 50h38l-4-4H6z" fill="#cfd6e4" />
          <path d="M42 34h14v14a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z" fill="#fff" />
          <path d="M56 38h3a3 3 0 0 1 0 6h-3" />
          <path d="M46 30c0-3 3-3 3-6M51 30c0-3 3-3 3-6" strokeWidth="2" />
          <path d="M12 34h10M12 40h16" stroke="#fff" />
        </Svg>
      );
    case "distinction": // gold A medal
      return (
        <Svg size={size}>
          <path d="M20 4l8 18M44 4l-8 18" strokeWidth="6" />
          <path d="M20 4l8 18M44 4l-8 18" stroke="#d8342c" strokeWidth="2.5" />
          <circle cx="32" cy="38" r="20" fill="#f6c344" />
          <circle cx="32" cy="38" r="14" fill="#ffd96b" />
          <text x="32" y="47" textAnchor="middle" fontFamily="Lilita One, system-ui" fontSize="24" fill="#a26b00" stroke="none">A</text>
        </Svg>
      );
    case "deans": // ribbon rosette
      return (
        <Svg size={size}>
          <path d="M22 36L14 60l10-4 6 8 4-24M42 36l8 24-10-4-6 8-4-24" fill="#1f3f9a" />
          <path
            d="M32 4l5 5 7-2 2 7 7 2-2 7 5 5-5 5 2 7-7 2-2 7-7-2-5 5-5-5-7 2-2-7-7-2 2-7-5-5 5-5-2-7 7-2 2-7 7 2z"
            fill="#6d8bff"
          />
          <circle cx="32" cy="26" r="10" fill="#fff" />
          <path d="M27 26l4 4 7-8" stroke="#1f3f9a" />
        </Svg>
      );
    case "surge": // calendar of X's
      return (
        <Svg size={size}>
          <rect x="8" y="12" width="48" height="44" rx="5" fill="#fff" />
          <path d="M8 24h48" />
          <rect x="8" y="12" width="48" height="12" rx="5" fill="#ff4a4a" />
          <path d="M20 6v10M44 6v10" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => <path key={`${r}${c}`} d={`M${16 + c * 13} ${30 + r * 8}l5 5M${21 + c * 13} ${30 + r * 8}l-5 5`} stroke="#d8342c" strokeWidth="2.4" />),
          )}
        </Svg>
      );
  }
}

/** The door with its OPEN sign. */
export function OfficeIcon({ size = 56, tutor = false }: { size?: number; tutor?: boolean }) {
  if (tutor)
    return (
      <Svg size={size}>
        <path d="M6 34h52" />
        <rect x="6" y="34" width="52" height="6" fill="#b0703c" />
        <path d="M12 40v18M52 40v18" />
        <path d="M40 34V20l-6-6 10-4 8 8-6 4" fill="#f6c344" />
        <circle cx="20" cy="18" r="6" fill="#ffd8b0" />
        <path d="M10 34c0-6 4-10 10-10s10 4 10 10" fill="#e0262f" />
      </Svg>
    );
  return (
    <Svg size={size}>
      <rect x="14" y="4" width="36" height="56" rx="2" fill="#b0703c" />
      <rect x="20" y="10" width="24" height="18" rx="2" fill="#9ed3ff" />
      <circle cx="42" cy="36" r="2.5" fill="#f6c344" />
      <path d="M24 36l8-6 8 6" strokeWidth="2" />
      <rect x="18" y="38" width="28" height="12" rx="3" fill="#2f9a55" />
      <text x="32" y="47.5" textAnchor="middle" fontFamily="Lilita One, system-ui" fontSize="9" fill="#fff" stroke="none">OPEN</text>
    </Svg>
  );
}

/** Small campus scenes for the credit notes. */
export function CreditScene({ value, size = 56 }: { value: number; size?: number }) {
  switch (value) {
    case 1: // seminar: lectern
      return (
        <Svg size={size}>
          <path d="M18 22h28l-4 10H22z" fill="#cfd6e4" />
          <path d="M24 32h16v24H24z" fill="#b0703c" />
          <path d="M16 56h32" />
          <path d="M28 14c0-6 8-6 8 0" />
          <path d="M44 8l8-4M48 14h8" stroke="#f6c344" />
        </Svg>
      );
    case 2: // lab goggles
      return (
        <Svg size={size}>
          <path d="M4 30c8-4 48-4 56 0" />
          <rect x="8" y="22" width="22" height="18" rx="8" fill="#9ed3ff" />
          <rect x="34" y="22" width="22" height="18" rx="8" fill="#9ed3ff" />
          <path d="M30 30h4" />
          <path d="M14 28l4-3M40 28l4-3" stroke="#fff" />
        </Svg>
      );
    case 3: // a book
      return (
        <Svg size={size}>
          <path d="M8 14c8-4 16-4 24 2v38c-8-6-16-6-24-2z" fill="#fff" />
          <path d="M56 14c-8-4-16-4-24 2v38c8-6 16-6 24-2z" fill="#ffe7a8" />
          <path d="M14 24h12M14 32h12M38 24h12M38 32h12" strokeWidth="2" />
        </Svg>
      );
    case 4: // a stack of books
      return (
        <Svg size={size}>
          <rect x="10" y="42" width="44" height="12" rx="2" fill="#d8342c" />
          <rect x="14" y="30" width="38" height="12" rx="2" fill="#2f86d6" />
          <rect x="8" y="18" width="40" height="12" rx="2" fill="#2f9a55" />
          <rect x="16" y="6" width="32" height="12" rx="2" fill="#f6c344" />
        </Svg>
      );
    case 5: // summer: sun over the sea
      return (
        <Svg size={size}>
          <circle cx="32" cy="30" r="12" fill="#f6c344" />
          <path d="M32 8v6M14 30H8M56 30h-6M18 16l4 4M46 16l-4 4" />
          <path d="M4 46c6-4 10 4 16 0s10 4 16 0 10 4 16 0 8 2 8 2v12H4z" fill="#2f86d6" />
        </Svg>
      );
    default: // overload: towers of paper under the moon
      return (
        <Svg size={size}>
          <path d="M44 4a9 9 0 1 0 12 12A7 7 0 0 1 44 4z" fill="#f6c344" />
          <rect x="6" y="20" width="16" height="36" fill="#fff" />
          <rect x="24" y="12" width="16" height="44" fill="#fff" />
          <rect x="42" y="28" width="16" height="28" fill="#fff" />
          <path d="M10 28h8M10 36h8M28 20h8M28 28h8M46 36h8" strokeWidth="2" />
          <path d="M2 56h60" />
        </Svg>
      );
  }
}

// ── player tokens ──────────────────────────────────────────────────────────
export const TOKENS = ["bird", "cap", "cup", "laptop", "umbrella", "bus"] as const;
export type Token = (typeof TOKENS)[number];

export function TokenIcon({ token, size = 40 }: { token: Token; size?: number }) {
  switch (token) {
    case "bird":
      return <RedBird size={size} plinth={false} />;
    case "cap":
      return (
        <Svg size={size}>
          <path d="M4 24L32 12l28 12-28 12z" fill="#2b2d33" />
          <path d="M16 30v12c8 6 24 6 32 0V30" fill="#3c3f48" />
          <path d="M54 26v16" />
          <circle cx="54" cy="44" r="3" fill="#f6c344" />
        </Svg>
      );
    case "cup":
      return (
        <Svg size={size}>
          <path d="M14 22h30l-4 34H18z" fill="#fff" />
          <path d="M16 34h26l-2 12H18z" fill="#b0703c" />
          <path d="M12 16h34v6H12z" fill="#d8342c" />
          <path d="M24 10c0-4 4-4 4-8M32 10c0-4 4-4 4-8" strokeWidth="2" />
        </Svg>
      );
    case "laptop":
      return (
        <Svg size={size}>
          <rect x="12" y="14" width="40" height="28" rx="3" fill="#5fb8ff" />
          <path d="M4 48h56l-4-6H8z" fill="#cfd6e4" />
          <path d="M24 26l4 4-4 4M34 34h8" stroke="#fff" />
        </Svg>
      );
    case "umbrella":
      return (
        <Svg size={size}>
          <path d="M6 30C6 16 18 8 32 8s26 8 26 22c-4-4-9-4-13 0-4-4-9-4-13 0-4-4-9-4-13 0-4-4-9-4-13 0z" fill="#f6c344" />
          <path d="M32 30v20a5 5 0 0 1-10 0" />
          <path d="M32 8v-2" />
        </Svg>
      );
    case "bus":
      return (
        <Svg size={size}>
          <rect x="8" y="10" width="48" height="38" rx="6" fill="#ff4a4a" />
          <rect x="14" y="16" width="36" height="14" rx="2" fill="#9ed3ff" />
          <circle cx="18" cy="50" r="5" fill="#2b2d33" />
          <circle cx="46" cy="50" r="5" fill="#2b2d33" />
          <path d="M14 38h6M44 38h6" stroke="#f6c344" />
        </Svg>
      );
  }
}

// ── the card back: the red bird in the atrium, the sea behind ─────────────
export function CardBackArt() {
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" className="back-art" aria-hidden>
      <defs>
        <linearGradient id="rb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#123a73" />
          <stop offset="0.55" stopColor="#2a6fb5" />
          <stop offset="0.56" stopColor="#1d5c9b" />
          <stop offset="1" stopColor="#0d2f5c" />
        </linearGradient>
      </defs>
      <rect width="100" height="140" fill="url(#rb-sky)" />
      {/* hills across the bay */}
      <path d="M0 76 Q 18 62 34 72 T 70 68 T 100 74 V 78 H 0 Z" fill="#1a4a7a" />
      {/* sea glints */}
      {[86, 94, 104, 116].map((y, i) => (
        <path key={y} d={`M${10 + i * 7} ${y}h${18 - i * 2}M${58 - i * 3} ${y + 4}h${14 + i}`} stroke="#7fc3ff" strokeWidth="1.4" strokeLinecap="round" opacity={0.7 - i * 0.12} />
      ))}
      {/* atrium glass arches */}
      <g stroke="#cfe6ff" strokeWidth="1.2" fill="none" opacity="0.55">
        <path d="M6 140 V 40 Q 50 4 94 40 V 140" />
        <path d="M18 140 V 48 Q 50 18 82 48 V 140" />
        <path d="M50 14 V 140" />
        <path d="M6 60 H 94 M6 96 H 94" />
      </g>
      {/* plinth and bird */}
      <rect x="36" y="112" width="28" height="10" rx="1.5" fill="#d9dee8" stroke={INK} strokeWidth="2" />
      <g transform="translate(22 62) scale(0.9)">
        <path d="M14 40 L4 50 L18 46 Z" fill="#a8141c" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M14 40 L30 22 L44 30 L40 46 L24 50 Z" fill="#e0262f" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M22 38 L36 28 L34 42 Z" fill="#a8141c" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M30 22 L38 10 L48 16 L44 30 Z" fill="#ff3b3f" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M48 16 L60 18 L46 22 Z" fill="#f6c344" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="42" cy="17" r="1.8" fill={INK} />
        <path d="M30 49 L29 55 M36 47 L36 55" stroke={INK} strokeWidth="2.2" />
      </g>
    </svg>
  );
}

/** The wordmark for menus. */
export function Logo({ size = 1 }: { size?: number }) {
  return (
    <div className="logo" style={{ fontSize: `${size}em` }}>
      <RedBird size={84 * size} className="logo-bird" />
      <div className="logo-words">
        <span className="l1">Red Bird</span>
        <span className="l2">Diaries</span>
      </div>
    </div>
  );
}
