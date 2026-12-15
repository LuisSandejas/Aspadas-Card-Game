// Hand-drawn parchment map of Castoria (procedural but seeded, so it never
// changes). Used as the battle table and as the campaign map.
import { memo, useMemo } from "react";
import { INK } from "./palette";

function rng(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function Mountain({ x, y, s }: { x: number; y: number; s: number }) {
  const w = 34 * s, h = 30 * s;
  return (
    <g>
      <path d={`M${x - w} ${y} L${x - w * 0.15} ${y - h} L${x + w * 0.2} ${y - h * 0.6} L${x + w * 0.45} ${y - h * 0.85} L${x + w} ${y}`} fill="#e7d6b0" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <path d={`M${x - w * 0.15} ${y - h} L${x - w * 0.05} ${y} L${x + w} ${y} L${x + w * 0.45} ${y - h * 0.85} L${x + w * 0.2} ${y - h * 0.6} Z`} fill="url(#hatch)" opacity={0.55} />
      <path d={`M${x - w * 0.15} ${y - h} L${x - w * 0.3} ${y - h * 0.6} L${x - w * 0.12} ${y - h * 0.68}`} fill="#fbf4e2" stroke={INK} strokeWidth={0.8} />
    </g>
  );
}

function Tree({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y - 8 * s} stroke={INK} strokeWidth={1.2} />
      <path d={`M${x} ${y - 26 * s} L${x + 8 * s} ${y - 8 * s} L${x - 8 * s} ${y - 8 * s} Z`} fill="#b9b27e" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
      <path d={`M${x} ${y - 26 * s} L${x + 8 * s} ${y - 8 * s} L${x} ${y - 8 * s} Z`} fill="url(#hatch)" opacity={0.6} />
    </g>
  );
}

function Compass({ x, y, r }: { x: number; y: number; r: number }) {
  const pts = (rot: number, len: number, wid: number) =>
    [0, 1, 2, 3].map((i) => {
      const a = rot + (i * Math.PI) / 2;
      const b1 = a + Math.PI / 4, b2 = a - Math.PI / 4;
      return `M${x} ${y} L${x + Math.cos(b1) * wid} ${y + Math.sin(b1) * wid} L${x + Math.cos(a) * len} ${y + Math.sin(a) * len} L${x + Math.cos(b2) * wid} ${y + Math.sin(b2) * wid} Z`;
    });
  return (
    <g>
      <circle cx={x} cy={y} r={r * 1.05} fill="none" stroke={INK} strokeWidth={1.2} />
      <circle cx={x} cy={y} r={r * 0.95} fill="none" stroke={INK} strokeWidth={0.6} strokeDasharray="2 4" />
      {pts(Math.PI / 4, r * 0.62, r * 0.12).map((d, i) => <path key={"m" + i} d={d} fill={i % 2 ? "#e7d6b0" : "#9a7a46"} stroke={INK} strokeWidth={1} />)}
      {pts(-Math.PI / 2, r, r * 0.16).map((d, i) => <path key={"c" + i} d={d} fill={i % 2 ? "#f3e7c8" : "#8e2224"} stroke={INK} strokeWidth={1.2} />)}
      <circle cx={x} cy={y} r={r * 0.08} fill="#d4a948" stroke={INK} strokeWidth={1} />
      <text x={x} y={y - r * 1.12} textAnchor="middle" className="map-n" fill={INK}>N</text>
    </g>
  );
}

export const MapArt = memo(function MapArt({ variant = "board", children }: { variant?: "board" | "campaign" | "title"; children?: React.ReactNode }) {
  const items = useMemo(() => {
    const r = rng(variant === "board" ? 7 : 19);
    const mountains: { x: number; y: number; s: number }[] = [];
    const ranges = variant === "campaign" ? [[900, 230, 14], [1180, 520, 9], [420, 360, 8]] : [[160, 220, 9], [1360, 760, 9], [1420, 200, 6], [220, 820, 6]];
    for (const [cx, cy, n] of ranges)
      for (let i = 0; i < n; i++) mountains.push({ x: cx + (r() - 0.5) * 300, y: cy + (r() - 0.5) * 120, s: 0.8 + r() * 0.9 });
    mountains.sort((a, b) => a.y - b.y);
    const trees: { x: number; y: number; s: number }[] = [];
    const forests = variant === "campaign" ? [[560, 520, 40], [300, 640, 16], [1240, 760, 14]] : [[420, 120, 18], [1180, 880, 18], [90, 520, 12], [1500, 500, 12]];
    for (const [cx, cy, n] of forests)
      for (let i = 0; i < n; i++) trees.push({ x: cx + (r() - 0.5) * 220, y: cy + (r() - 0.5) * 110, s: 0.8 + r() * 0.6 });
    trees.sort((a, b) => a.y - b.y);
    return { mountains, trees };
  }, [variant]);

  const labels =
    variant === "campaign"
      ? []
      : [
          { x: 800, y: 70, t: "The Periphery", big: true },
          { x: 200, y: 330, t: "Bundok Abo" },
          { x: 1380, y: 860, t: "The Molave Wood" },
          { x: 1420, y: 300, t: "Mount Makiling" },
        ];

  return (
    <svg className={`map-art map-${variant}`} viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="1600" height="1000" fill="url(#parchment)" />
      {/* sea along the west & south */}
      <path d="M0 0 L140 0 C110 120 170 220 120 330 C80 420 150 520 110 640 C80 740 180 820 260 880 C360 940 520 920 640 1000 L0 1000 Z" fill="#b9c7c0" opacity="0.55" />
      <path d="M140 0 C110 120 170 220 120 330 C80 420 150 520 110 640 C80 740 180 820 260 880 C360 940 520 920 640 1000" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M118 0 C88 120 148 220 98 330 C58 420 128 520 88 640 C58 740 158 840 238 900 C338 960 500 940 600 1000" fill="none" stroke={INK} strokeWidth="0.8" opacity="0.6" />
      {Array.from({ length: 26 }, (_, i) => (
        <path key={i} d={`M${20 + (i % 4) * 22} ${40 + i * 36} q6 -5 12 0 q6 5 12 0`} fill="none" stroke={INK} strokeWidth="1" opacity="0.45" />
      ))}
      {/* rivers */}
      <path d="M1600 420 C1480 440 1380 380 1260 430 C1120 490 1060 600 920 620 C780 640 700 560 560 600 C430 640 380 760 260 880" fill="none" stroke="#6f8f9a" strokeWidth="4" opacity="0.75" />
      <path d="M1600 420 C1480 440 1380 380 1260 430 C1120 490 1060 600 920 620 C780 640 700 560 560 600 C430 640 380 760 260 880" fill="none" stroke={INK} strokeWidth="0.8" opacity="0.6" />
      <path d="M980 0 C990 120 1060 180 1040 300 C1030 380 1120 420 1260 430" fill="none" stroke="#6f8f9a" strokeWidth="2.6" opacity="0.7" />
      {/* roads */}
      <path d="M240 760 C400 700 520 560 640 520 C780 470 880 560 1000 520 C1120 480 1200 300 1320 160" fill="none" stroke="#7a5a36" strokeWidth="2" strokeDasharray="8 7" opacity="0.6" />
      {items.trees.map((t, i) => <Tree key={i} {...t} />)}
      {items.mountains.map((m, i) => <Mountain key={i} {...m} />)}
      {/* rhumb lines */}
      <g stroke={INK} strokeWidth="0.6" opacity="0.18">
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return <line key={i} x1={1460} y1={120} x2={1460 + Math.cos(a) * 1800} y2={120 + Math.sin(a) * 1800} />;
        })}
      </g>
      <Compass x={1460} y={120} r={70} />
      {labels.map((l) => (
        <text key={l.t} x={l.x} y={l.y} textAnchor="middle" className={l.big ? "map-label big" : "map-label"} fill={INK}>
          {l.t}
        </text>
      ))}
      {/* sea serpent */}
      <g transform="translate(60 470)" opacity="0.65">
        <path d="M0 0 c10 -20 26 -20 30 0 c4 18 20 18 26 0 c6 -18 22 -18 28 2" fill="none" stroke={INK} strokeWidth="2.4" />
        <circle cx="86" cy="-2" r="2" fill={INK} />
      </g>
      {children}
      {/* burnt edges */}
      <rect width="1600" height="1000" fill="url(#map-edge)" />
      <defs>
        <radialGradient id="map-edge" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.6" stopColor="#3a2412" stopOpacity="0" />
          <stop offset="0.92" stopColor="#3a2412" stopOpacity="0.55" />
          <stop offset="1" stopColor="#1a0e06" stopOpacity="0.9" />
        </radialGradient>
      </defs>
    </svg>
  );
});
