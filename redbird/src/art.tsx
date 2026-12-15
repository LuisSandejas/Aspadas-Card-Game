// ─────────────────────────────────────────────────────────────────────────────
//  The look of Red Bird Diaries: fine line icons in the manner of a printed
//  card game, and the red bird of the atrium drawn after the sculpture.
// ─────────────────────────────────────────────────────────────────────────────
import type { ReactNode } from "react";
import type { ActionId, Colour } from "./engine/cards";

type P = { size?: number; className?: string };

/** Monoline icon: draws in currentColor. */
const Line = ({ size = 40, className, children, sw = 2.4 }: P & { children: ReactNode; sw?: number }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
    {children}
  </svg>
);

// ── the red bird ───────────────────────────────────────────────────────────
// A tall blade sweeping up to the left, a crescent hooking up to the right,
// and two shards between them, on a bronze plinth.
export function RedBird({ size = 64, className, plinth = true }: P & { plinth?: boolean }) {
  const h = plinth ? 176 : 164;
  return (
    <svg viewBox={`0 0 100 ${h}`} height={size} width={(size * 100) / h} className={className} aria-hidden>
      <defs>
        <linearGradient id="rb-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8232b" />
          <stop offset="0.6" stopColor="#c8141c" />
          <stop offset="1" stopColor="#9c0f15" />
        </linearGradient>
        <linearGradient id="rb-bronze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8884a" />
          <stop offset="1" stopColor="#7a5528" />
        </linearGradient>
      </defs>
      {/* the blade */}
      <path d="M8 2 C 30 14 44 34 42 58 C 40 80 22 92 18 114 C 14 136 30 156 50 162 L 58 162 C 42 150 34 134 38 116 C 44 94 60 80 58 56 C 56 32 34 12 8 2 Z" fill="url(#rb-red)" />
      {/* the crescent */}
      <path d="M50 162 C 76 162 94 146 97 116 C 98 108 97 102 95 98 C 92 122 80 142 60 146 C 56 147 53 146 51 144 Z" fill="url(#rb-red)" />
      {/* the dark shard */}
      <path d="M44 162 L 58 102 L 64 162 Z" fill="#7d0b10" />
      {/* the pink shard */}
      <path d="M60 140 L 72 112 L 66 156 Z" fill="#e5336f" />
      <path d="M40 30 C 44 40 45 50 44 58" stroke="#ff6a6f" strokeWidth="1.4" fill="none" opacity="0.6" />
      {plinth && <rect x="22" y="162" width="62" height="10" rx="1.5" fill="url(#rb-bronze)" />}
    </svg>
  );
}

// ── subjects ───────────────────────────────────────────────────────────────
export function SubjectIcon({ colour, size = 32 }: { colour: Colour; size?: number }) {
  switch (colour) {
    case "brown":
      return (
        <Line size={size}>
          <path d="M8 40h32M10 36h28M12 18v18M20 18v18M28 18v18M36 18v18M8 18h32L24 8z" />
        </Line>
      );
    case "lightblue":
      return (
        <Line size={size}>
          <path d="M6 10h24v14H16l-6 5v-5H6z" />
          <path d="M34 18h8v14h-4v5l-6-5H22v-4" />
        </Line>
      );
    case "pink":
      return (
        <Line size={size}>
          <circle cx="17" cy="16" r="5" />
          <circle cx="32" cy="16" r="5" />
          <path d="M7 38c0-7 4-12 10-12s10 5 10 12M22 38c0-7 4-12 10-12s10 5 10 12" />
        </Line>
      );
    case "orange":
      return (
        <Line size={size}>
          <path d="M16 4c0 12 16 14 16 26S16 32 16 44M32 4c0 12-16 14-16 26s16 2 16 14M19 12h10M19 36h10M21 24h6" />
        </Line>
      );
    case "black":
      return (
        <Line size={size}>
          <path d="M19 4h10M21 4v12L9 38a3 3 0 0 0 3 5h24a3 3 0 0 0 3-5L27 16V4M13 30h22" />
        </Line>
      );
    case "palegreen":
      return (
        <Line size={size}>
          <circle cx="20" cy="20" r="11" />
          <path d="M28 28l12 12" />
        </Line>
      );
    case "red":
      return (
        <Line size={size}>
          <circle cx="24" cy="24" r="6" />
          <path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4" />
        </Line>
      );
    case "yellow":
      return (
        <Line size={size}>
          <path d="M6 42h36M12 12v26M24 6v22M36 16v20" />
          <rect x="9" y="18" width="6" height="12" />
          <rect x="21" y="10" width="6" height="12" />
          <rect x="33" y="20" width="6" height="10" />
        </Line>
      );
    case "green":
      return (
        <Line size={size}>
          <path d="M36 8H12l12 16-12 16h24" />
        </Line>
      );
    case "darkblue":
      return (
        <Line size={size} sw={1.8}>
          <path d="M10 12l14 4M10 12l14 20M10 36l14-20M10 36l14 4M24 16l14 8M24 32l14-8M24 16v16" />
          {[
            [10, 12],
            [10, 36],
            [24, 16],
            [24, 32],
            [38, 24],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="3.4" fill="currentColor" />
          ))}
        </Line>
      );
  }
}

// ── actions ────────────────────────────────────────────────────────────────
export function ActionIcon({ id, size = 40 }: { id: ActionId; size?: number }) {
  switch (id) {
    case "transfer":
      return (
        <Line size={size}>
          <rect x="6" y="10" width="22" height="28" rx="2" />
          <path d="M11 18h12M11 24h12M11 30h8M30 24h12M36 18l6 6-6 6" />
        </Line>
      );
    case "appeal":
      return (
        <Line size={size}>
          <path d="M20 8l12 12M16 12l12 12M18 10l8-6 12 12-6 8M24 22L8 38M26 42h16" />
        </Line>
      );
    case "snipe":
      return (
        <Line size={size}>
          <path d="M14 8h20v18H14zM10 26h28v5H10zM14 31v11M34 31v11" />
          <path d="M40 8l4-4M40 14h5" />
        </Line>
      );
    case "adddrop":
      return (
        <Line size={size}>
          <path d="M6 16h30M30 10l6 6-6 6M42 32H12M18 26l-6 6 6 6" />
        </Line>
      );
    case "fine":
      return (
        <Line size={size}>
          <path d="M8 8h20a4 4 0 0 1 4 4v28H12a4 4 0 0 1-4-4zM8 36a4 4 0 0 1 4-4h20" />
          <path d="M34 6l10 4-3 8-9-3zM36 10h0" />
        </Line>
      );
    case "typhoon":
      return (
        <Line size={size}>
          <path d="M24 4v40M24 8l14 22H10z" />
          <text x="24" y="27" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor" stroke="none" fontFamily="Barlow Condensed, sans-serif">
            8
          </text>
        </Line>
      );
    case "allnighter":
      return (
        <Line size={size}>
          <path d="M34 4a8 8 0 1 0 9 9 6 6 0 0 1-9-9zM6 22h20v14H6zM2 40h28" />
          <path d="M32 26h10v10a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4zM42 29h2a3 3 0 0 1 0 6h-2" />
        </Line>
      );
    case "distinction":
      return (
        <Line size={size}>
          <circle cx="24" cy="28" r="12" />
          <path d="M16 6l6 12M32 6l-6 12M20 33l4-10 4 10M21.5 30h5" />
        </Line>
      );
    case "deans":
      return (
        <Line size={size}>
          <circle cx="24" cy="18" r="11" />
          <path d="M17 26l-5 16 6-3 4 5 2-14M31 26l5 16-6-3-4 5-2-14M19 18l4 4 7-7" />
        </Line>
      );
    case "surge":
      return (
        <Line size={size}>
          <rect x="6" y="10" width="36" height="32" rx="3" />
          <path d="M6 18h36M14 6v8M34 6v8M13 24l4 4M17 24l-4 4M22 24l4 4M26 24l-4 4M31 24l4 4M35 24l-4 4M13 33l4 4M17 33l-4 4M22 33l4 4M26 33l-4 4" />
        </Line>
      );
  }
}

export function OfficeIcon({ size = 40, tutor = false }: { size?: number; tutor?: boolean }) {
  if (tutor)
    return (
      <Line size={size}>
        <circle cx="14" cy="14" r="5" />
        <path d="M5 32c0-6 4-10 9-10s9 4 9 10M4 32h40M8 32v12M40 32v12M28 32V20l10-4 4 6-8 4" />
      </Line>
    );
  return (
    <Line size={size}>
      <path d="M12 4h24v40H12zM6 44h36M16 10h16v10H16z" />
      <circle cx="31" cy="27" r="1.6" fill="currentColor" />
      <path d="M15 31h18v7H15z" />
    </Line>
  );
}

export function CreditScene({ value, size = 40 }: { value: number; size?: number }) {
  switch (value) {
    case 1:
      return (
        <Line size={size}>
          <path d="M12 16h24l-3 8H15zM18 24h12v18H18zM12 42h24M20 10a4 4 0 0 1 8 0" />
        </Line>
      );
    case 2:
      return (
        <Line size={size}>
          <path d="M4 22c6-3 34-3 40 0" />
          <rect x="6" y="18" width="16" height="13" rx="6" />
          <rect x="26" y="18" width="16" height="13" rx="6" />
          <path d="M22 24h4" />
        </Line>
      );
    case 3:
      return (
        <Line size={size}>
          <path d="M6 10c6-3 12-3 18 2v28c-6-5-12-5-18-2zM42 10c-6-3-12-3-18 2v28c6-5 12-5 18-2z" />
        </Line>
      );
    case 4:
      return (
        <Line size={size}>
          <rect x="8" y="32" width="32" height="8" />
          <rect x="11" y="24" width="28" height="8" />
          <rect x="6" y="16" width="30" height="8" />
          <rect x="12" y="8" width="24" height="8" />
        </Line>
      );
    case 5:
      return (
        <Line size={size}>
          <circle cx="24" cy="22" r="8" />
          <path d="M24 6v4M8 22h4M36 22h4M13 11l3 3M35 11l-3 3M4 36c5-3 8 3 13 0s8 3 13 0 8 3 14 0M4 42c5-3 8 3 13 0s8 3 13 0 8 3 14 0" />
        </Line>
      );
    default:
      return (
        <Line size={size}>
          <path d="M32 4a7 7 0 1 0 9 9 5 5 0 0 1-9-9zM6 16h10v26H6zM18 10h10v32H18zM30 24h10v18H30zM2 42h44" />
        </Line>
      );
  }
}

// ── player tokens ──────────────────────────────────────────────────────────
export const TOKENS = ["bird", "cap", "cup", "laptop", "umbrella", "bus"] as const;
export type Token = (typeof TOKENS)[number];

export function TokenIcon({ token, size = 28 }: { token: Token; size?: number }) {
  switch (token) {
    case "bird":
      return <RedBird size={size} plinth={false} />;
    case "cap":
      return (
        <Line size={size}>
          <path d="M4 18L24 10l20 8-20 8zM12 22v10c6 4 18 4 24 0V22M40 20v12" />
        </Line>
      );
    case "cup":
      return (
        <Line size={size}>
          <path d="M10 16h24l-3 28H13zM8 10h28v6H8zM12 28h20" />
        </Line>
      );
    case "laptop":
      return (
        <Line size={size}>
          <rect x="9" y="10" width="30" height="20" rx="2" />
          <path d="M4 36h40l-3-6H7zM18 18l3 3-3 3M24 24h6" />
        </Line>
      );
    case "umbrella":
      return (
        <Line size={size}>
          <path d="M4 22C4 12 13 6 24 6s20 6 20 16c-3-3-7-3-10 0-3-3-7-3-10 0-3-3-7-3-10 0-3-3-7-3-10 0zM24 22v16a4 4 0 0 1-8 0" />
        </Line>
      );
    case "bus":
      return (
        <Line size={size}>
          <rect x="8" y="6" width="32" height="32" rx="4" />
          <path d="M8 22h32M14 38v4M34 38v4M14 30h2M32 30h2" />
        </Line>
      );
  }
}

// ── the card back ──────────────────────────────────────────────────────────
export function CardBackArt() {
  return (
    <div className="back-art">
      <div className="back-frame">
        <RedBird size={64} className="back-bird" />
        <div className="back-words">
          <span>RED BIRD</span>
          <span>DIARIES</span>
        </div>
      </div>
    </div>
  );
}

export function Logo({ size = 1 }: { size?: number }) {
  return (
    <div className="logo" style={{ fontSize: `${size}em` }}>
      <RedBird size={110 * size} className="logo-bird" />
      <div className="logo-words">
        <span className="l0">A campus card game</span>
        <span className="l1">Red Bird</span>
        <span className="l2">Diaries</span>
      </div>
    </div>
  );
}
