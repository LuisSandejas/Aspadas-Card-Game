// The map of the Periphery, drawn after the manner of the old fantasy atlases:
// black and red ink on cream paper, coasts ringed with fading water lines,
// mountains shaded on their eastern faces, forests of small round crowned
// trees, tapering rivers, a ruled border with a grid of letters and numbers,
// curved lettering for seas and ranges, and a galleon under sail.
//
// Everything is generated from fixed seeds, so the map never changes.
import { memo, useMemo, type ReactNode } from "react";

export const MAP_W = 1600;
export const MAP_H = 1000;
const INK = "#2a1b10";
const RED = "#8f2418";
const PAPER = "#efe2c2";
const LAND = "#f3e8cc";

type P = [number, number];

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fractal coastline: split every edge and push its middle out or in. */
function roughen(pts: P[], seed: number, depth: number, amp: number): P[] {
  const r = rng(seed);
  let cur = pts;
  let a = amp;
  for (let d = 0; d < depth; d++) {
    const out: P[] = [];
    for (let i = 0; i < cur.length; i++) {
      const p = cur[i];
      const q = cur[(i + 1) % cur.length];
      out.push(p);
      const mx = (p[0] + q[0]) / 2;
      const my = (p[1] + q[1]) / 2;
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const len = Math.hypot(dx, dy) || 1;
      const off = (r() - 0.5) * 2 * a * Math.min(1, len / 60);
      out.push([mx - (dy / len) * off, my + (dx / len) * off]);
    }
    cur = out;
    a *= 0.55;
  }
  return cur;
}

/** A smooth closed path through the points (Catmull Rom turned into cubic curves). */
function smoothClosed(pts: P[]): string {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}

function smoothOpen(pts: P[]): string {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function inside(pt: P, poly: P[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Points spread evenly along a polyline. */
function along(line: P[], step: number, r: () => number, jitter: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([ax + (bx - ax) * t + (r() - 0.5) * jitter, ay + (by - ay) * t + (r() - 0.5) * jitter]);
    }
  }
  out.push(line[line.length - 1]);
  return out;
}

// ── the lands ───────────────────────────────────────────────────────────────
const ISLES: { pts: P[]; seed: number; amp: number }[] = [
  {
    // Maharlika, the great isle, with a long arm to the south east and a deep bay below the Wood
    seed: 11,
    amp: 30,
    pts: [
      [436, 170], [470, 120], [540, 104], [600, 128], [660, 92], [748, 70], [812, 96], [880, 84], [940, 128], [992, 120], [1030, 176], [1012, 226],
      [1060, 268], [1110, 300], [1168, 352], [1230, 386], [1290, 452], [1262, 474], [1196, 452], [1170, 500], [1120, 540], [1060, 548], [1010, 596],
      [960, 646], [930, 700], [880, 722], [846, 690], [800, 700], [760, 650], [720, 604], [690, 560], [640, 586], [600, 560], [580, 510], [540, 490],
      [492, 500], [450, 470], [420, 420], [440, 380], [400, 330], [384, 270], [410, 220],
    ],
  },
  { seed: 23, amp: 24, pts: [[150, 640], [210, 600], [270, 612], [320, 586], [380, 612], [446, 660], [420, 706], [440, 756], [380, 800], [330, 840], [262, 826], [214, 846], [160, 792], [176, 740], [128, 700]] },
  { seed: 37, amp: 24, pts: [[1170, 712], [1230, 676], [1290, 650], [1350, 676], [1410, 668], [1478, 728], [1450, 786], [1470, 836], [1400, 858], [1340, 902], [1262, 880], [1210, 894], [1170, 836], [1190, 780]] },
];
const ISLETS: [number, number, number][] = [
  [620, 820, 30], [702, 872, 18], [1030, 830, 40], [1540, 480, 30], [1236, 180, 22], [250, 320, 30], [130, 450, 16], [560, 720, 14], [1110, 910, 16], [1360, 540, 20], [1520, 600, 12], [96, 220, 14],
];

const RANGES: { line: P[]; size: number; seed: number }[] = [
  { line: [[520, 176], [590, 190], [660, 176], [720, 200], [800, 250], [866, 300], [920, 332]], size: 0.95, seed: 5 },
  { line: [[930, 220], [990, 256], [1040, 320], [1080, 360]], size: 0.75, seed: 6 },
  { line: [[1260, 730], [1320, 760], [1390, 790]], size: 0.8, seed: 7 },
  { line: [[220, 690], [280, 700], [340, 720]], size: 0.75, seed: 8 },
];

const FORESTS: { poly: P[]; seed: number; density: number }[] = [
  { seed: 101, density: 14, poly: [[510, 300], [590, 276], [680, 296], [720, 350], [706, 430], [660, 470], [600, 468], [560, 420], [500, 400], [480, 340]] },
  { seed: 102, density: 16, poly: [[240, 740], [320, 740], [380, 770], [340, 810], [260, 812], [220, 780]] },
  { seed: 103, density: 16, poly: [[1240, 800], [1320, 810], [1380, 840], [1320, 876], [1240, 864]] },
  { seed: 104, density: 17, poly: [[1040, 450], [1110, 440], [1150, 480], [1110, 520], [1050, 515]] },
];

const RIVERS: P[][] = [
  [[820, 300], [834, 380], [868, 452], [842, 540], [858, 620], [850, 700]],
  [[630, 210], [588, 268], [540, 300], [500, 360], [470, 420], [452, 456]],
  [[1000, 340], [1040, 400], [1100, 420], [1160, 410], [1210, 440]],
  [[700, 210], [716, 290], [690, 380], [700, 470], [690, 560]],
];

/** Where the tale's chapters lie upon the map. */
export const PLACES: Record<string, P> = {
  c1: [470, 440],
  c2: [612, 392],
  c3: [852, 664],
  c4: [1000, 470],
  c5: [760, 236],
  c6: [960, 168],
};

type Label = { t: string; x: number; y: number; size: number; red?: boolean; italic?: boolean; spacing?: number; rot?: number; path?: string };
const LABELS: Label[] = [
  { t: "MAHARLIKA", x: 0, y: 0, size: 40, red: true, spacing: 20, path: "M600 520 C720 560 900 560 1080 500" },
  { t: "Bundok Abo", x: 0, y: 0, size: 21, italic: true, path: "M640 290 C700 300 760 320 830 360", spacing: 3 },
  { t: "The Molave Wood", x: 0, y: 0, size: 18, italic: true, path: "M500 280 C560 258 640 256 700 276", spacing: 1 },
  { t: "ISLA CENIZA", x: 300, y: 872, size: 22, red: true, spacing: 8 },
  { t: "PULO NG PILAK", x: 1320, y: 942, size: 22, red: true, spacing: 8 },
  { t: "Dagat Kanluran", x: 0, y: 0, size: 34, italic: true, spacing: 10, path: "M90 560 C120 420 170 300 250 200" },
  { t: "Dagat Silangan", x: 0, y: 0, size: 34, italic: true, spacing: 10, path: "M1290 300 C1360 360 1420 420 1470 560" },
  { t: "The Narrows", x: 0, y: 0, size: 20, italic: true, spacing: 4, path: "M560 650 C620 690 700 720 790 760" },
  { t: "Lawa ng Tala", x: 950, y: 600, size: 15, italic: true },
];

// ── drawing helpers ─────────────────────────────────────────────────────────
function Peak({ x, y, w, h, r }: { x: number; y: number; w: number; h: number; r: () => number }) {
  const ax = x + (r() - 0.5) * w * 0.25;
  const ay = y - h;
  const lx = x - w / 2, rx = x + w / 2;
  const kink: P = [ax + w * (0.18 + r() * 0.1), ay + h * (0.3 + r() * 0.15)];
  const left = `M${lx.toFixed(1)} ${y.toFixed(1)} Q${(lx + ax) / 2 - 2} ${(y + ay) / 2 + 3} ${ax.toFixed(1)} ${ay.toFixed(1)}`;
  const right = ` L${kink[0].toFixed(1)} ${kink[1].toFixed(1)} Q${(kink[0] + rx) / 2 + 3} ${(kink[1] + y) / 2 - 2} ${rx.toFixed(1)} ${y.toFixed(1)}`;
  // hatching down the shaded eastern face
  let hatch = "";
  const n = Math.max(4, Math.round(w / 4.2));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    // a point on the right slope
    const sx = t < 0.35 ? ax + (kink[0] - ax) * (t / 0.35) : kink[0] + (rx - kink[0]) * ((t - 0.35) / 0.65);
    const sy = t < 0.35 ? ay + (kink[1] - ay) * (t / 0.35) : kink[1] + (y - kink[1]) * ((t - 0.35) / 0.65);
    const ex = sx - (sx - ax) * 0.18 - 1;
    const ey = y - (y - sy) * 0.08;
    if (ey - sy < 3) continue;
    hatch += `M${sx.toFixed(1)} ${(sy + 1.5).toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }
  const spine = `M${ax.toFixed(1)} ${(ay + 2).toFixed(1)}Q${(ax + 3).toFixed(1)} ${(ay + h * 0.45).toFixed(1)} ${(ax - w * 0.06).toFixed(1)} ${(y - h * 0.12).toFixed(1)}`;
  return (
    <g>
      <path d={left + right + "Z"} fill={LAND} />
      <path d={left + right} fill="none" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <path d={hatch + spine} fill="none" stroke={INK} strokeWidth={0.75} strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

function treePath(x: number, y: number, s: number, r: () => number): string {
  const w = 7 * s, h = 9 * s;
  const b = 0.6 + r() * 0.5;
  // a little round crown of two or three lobes, upon a short trunk
  return (
    `M${(x - w).toFixed(1)} ${y.toFixed(1)}` +
    `C${(x - w * 1.25).toFixed(1)} ${(y - h * 0.7).toFixed(1)} ${(x - w * 0.4).toFixed(1)} ${(y - h * (1.15 + b * 0.1)).toFixed(1)} ${x.toFixed(1)} ${(y - h).toFixed(1)}` +
    `C${(x + w * 0.45).toFixed(1)} ${(y - h * 1.2).toFixed(1)} ${(x + w * 1.25).toFixed(1)} ${(y - h * 0.75).toFixed(1)} ${(x + w).toFixed(1)} ${y.toFixed(1)}` +
    `Q${x.toFixed(1)} ${(y + 2 * s).toFixed(1)} ${(x - w).toFixed(1)} ${y.toFixed(1)}Z` +
    `M${x.toFixed(1)} ${(y + 0.8 * s).toFixed(1)}L${x.toFixed(1)} ${(y + 4.5 * s).toFixed(1)}`
  );
}

function Galleon({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} stroke={INK} strokeLinejoin="round" strokeLinecap="round">
      <path d="M-34 0 Q-30 12 -10 13 L22 13 Q34 10 40 -4 L28 -2 L-22 -2 L-30 -8 Z" fill={LAND} strokeWidth="1.4" />
      <path d="M-24 4 H30 M-20 8 H26" fill="none" strokeWidth="0.6" />
      <path d="M-14 -2 V-46 M6 -2 V-54 M24 -2 V-40" fill="none" strokeWidth="1.2" />
      <path d="M-24 -40 Q-14 -36 -4 -40 L-4 -18 Q-14 -14 -24 -18 Z" fill={LAND} strokeWidth="1.1" />
      <path d="M-5 -50 Q6 -46 17 -50 L17 -26 Q6 -22 -5 -26 Z" fill={LAND} strokeWidth="1.1" />
      <path d="M-4 -22 Q6 -18 16 -22 L16 -6 Q6 -3 -4 -6 Z" fill={LAND} strokeWidth="1.1" />
      <path d="M16 -36 Q24 -33 32 -36 L32 -16 Q24 -13 16 -16 Z" fill={LAND} strokeWidth="1.1" />
      <path d="M40 -4 L58 -14 M6 -54 l7 3 -7 3" fill="none" strokeWidth="1" />
      <path d="M6 -54 l9 2.5 -9 2.5 Z" fill={RED} strokeWidth="0.6" />
      <path d="M-40 16 q8 -4 16 0 q8 4 16 0 M14 17 q8 -4 16 0 q8 4 16 0" fill="none" strokeWidth="0.8" opacity="0.7" />
    </g>
  );
}

function Outrigger({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M-26 0 Q0 8 26 0 Q0 3 -26 0 Z" fill={LAND} strokeWidth="1.2" />
      <path d="M-14 1 L-14 9 M14 1 L14 9 M-22 10 H22" strokeWidth="0.9" />
      <path d="M0 0 V-30 M0 -30 L-18 -4 Q-6 -10 0 -2" strokeWidth="1" />
      <path d="M0 -30 L-18 -4 Q-6 -10 0 -2 Z" fill={LAND} strokeWidth="1" />
      <path d="M-30 4 q6 -3 12 0 q6 3 12 0" strokeWidth="0.7" opacity="0.7" />
    </g>
  );
}

function Compass({ x, y, r }: { x: number; y: number; r: number }) {
  const star = (rot: number, len: number, wid: number, fillA: string, fillB: string, sw: number) =>
    [0, 1, 2, 3].map((i) => {
      const a = rot + (i * Math.PI) / 2;
      const b1 = a + Math.PI / 4, b2 = a - Math.PI / 4;
      const tip: P = [x + Math.cos(a) * len, y + Math.sin(a) * len];
      const s1: P = [x + Math.cos(b1) * wid, y + Math.sin(b1) * wid];
      const s2: P = [x + Math.cos(b2) * wid, y + Math.sin(b2) * wid];
      return (
        <g key={`${rot}-${i}`}>
          <path d={`M${x} ${y} L${s1[0]} ${s1[1]} L${tip[0]} ${tip[1]} Z`} fill={fillA} stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
          <path d={`M${x} ${y} L${s2[0]} ${s2[1]} L${tip[0]} ${tip[1]} Z`} fill={fillB} stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
        </g>
      );
    });
  return (
    <g>
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={INK} strokeWidth={1} />
      <circle cx={x} cy={y} r={r * 0.56} fill="none" stroke={INK} strokeWidth={0.5} />
      {Array.from({ length: 32 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        const l = i % 4 === 0 ? 0.5 : 0.53;
        return <line key={i} x1={x + Math.cos(a) * r * l} y1={y + Math.sin(a) * r * l} x2={x + Math.cos(a) * r * 0.56} y2={y + Math.sin(a) * r * 0.56} stroke={INK} strokeWidth={0.6} />;
      })}
      {star(-Math.PI / 4, r * 0.5, r * 0.08, LAND, INK, 0.8)}
      {star(-Math.PI / 2, r, r * 0.12, LAND, INK, 1)}
      <circle cx={x} cy={y} r={r * 0.05} fill={LAND} stroke={INK} strokeWidth={0.8} />
      <text x={x} y={y - r * 1.08} textAnchor="middle" className="atlas-label" fontSize={r * 0.36} fill={RED}>
        N
      </text>
      <path d={`M${x} ${y - r * 1.0} l-4 -9 4 3 4 -3 z`} fill={RED} />
    </g>
  );
}

function Scale({ x, y }: { x: number; y: number }) {
  const seg = 34;
  return (
    <g>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={x + i * seg} y={y} width={seg} height={6} fill={i % 2 ? LAND : INK} stroke={INK} strokeWidth={0.8} />
      ))}
      {[0, 50, 100, 150, 200, 250].map((v, i) => (
        <text key={v} x={x + i * seg} y={y - 5} textAnchor="middle" className="atlas-label" fontSize={10} fill={INK}>
          {v}
        </text>
      ))}
      <text x={x + seg * 2.5} y={y + 22} textAnchor="middle" className="atlas-label italic" fontSize={13} fill={INK}>
        Leagues
      </text>
    </g>
  );
}

function Town({ x, y, s = 1, red = false }: { x: number; y: number; s?: number; red?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth={1.1} strokeLinejoin="round">
      <path d="M-9 4 V-8 H-6 V-11 H-3 V-8 H0 V-16 H3 V-19 H6 V-16 H9 V4 Z" fill={red ? "#c98b6a" : LAND} />
      <path d="M2 -6 h3 v5 h-3z" fill={INK} strokeWidth={0} />
      <path d="M4.5 -19 V-27 l7 2.5 -7 2.5" fill={RED} strokeWidth={0.8} />
    </g>
  );
}

// ── the map ─────────────────────────────────────────────────────────────────
export type AtlasVariant = "title" | "campaign" | "table";

export const Atlas = memo(function Atlas({ variant, children, faded = false }: { variant: AtlasVariant; children?: ReactNode; faded?: boolean }) {
  const g = useMemo(() => {
    const isles = ISLES.map((i) => roughen(i.pts, i.seed, 6, i.amp));
    const islets = ISLETS.map(([x, y, rr], k) => {
      const base: P[] = Array.from({ length: 9 }, (_, j) => {
        const a = (j / 9) * Math.PI * 2;
        return [x + Math.cos(a) * rr * (0.8 + ((k * 7 + j * 3) % 5) * 0.08), y + Math.sin(a) * rr * 0.75];
      });
      return roughen(base, 300 + k, 4, rr * 0.45);
    });
    const coast = [...isles, ...islets].map(smoothClosed).join(" ");
    const landPolys = [...isles, ...islets];

    // mountains along each range, nearer peaks drawn last
    const peaks: { x: number; y: number; w: number; h: number; seed: number }[] = [];
    for (const rg of RANGES) {
      const r = rng(rg.seed);
      for (const [x, y] of along(rg.line, 19 * rg.size, r, 18)) {
        const w = (30 + r() * 20) * rg.size;
        peaks.push({ x, y, w, h: w * (0.75 + r() * 0.35), seed: Math.floor(r() * 1e6) });
        if (r() < 0.6) {
          const w2 = w * (0.55 + r() * 0.25);
          peaks.push({ x: x + (r() - 0.5) * 30, y: y + 14 + r() * 10, w: w2, h: w2 * 0.8, seed: Math.floor(r() * 1e6) });
        }
      }
    }
    peaks.sort((a, b) => a.y - b.y);

    // foothills about the ranges
    const hills: P[] = [];
    {
      const r = rng(77);
      for (const rg of RANGES)
        for (const [x, y] of along(rg.line, 40, r, 40)) {
          if (r() < 0.7) hills.push([x + (r() - 0.5) * 60, y + 36 + r() * 30]);
        }
    }
    const hillPath = hills
      .filter((p) => landPolys.some((poly) => inside(p, poly)))
      .map(([x, y]) => `M${x - 9} ${y}Q${x} ${y - 11} ${x + 9} ${y}M${x + 2} ${y - 4}l3 4M${x + 5} ${y - 3}l2 3`)
      .join("");

    // forests: trees set out in loose rows and drawn back to front
    const trees: string[] = [];
    for (const f of FORESTS) {
      const r = rng(f.seed);
      const xs = f.poly.map((p) => p[0]), ys = f.poly.map((p) => p[1]);
      const pts: P[] = [];
      for (let y = Math.min(...ys); y < Math.max(...ys); y += f.density * 0.62)
        for (let x = Math.min(...xs); x < Math.max(...xs); x += f.density) {
          const p: P = [x + (r() - 0.5) * f.density * 0.7, y + (r() - 0.5) * f.density * 0.4];
          if (inside(p, f.poly)) pts.push(p);
        }
      pts.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of pts) trees.push(treePath(x, y, 0.85 + r() * 0.35, r));
    }

    const rivers = RIVERS.map((line, i) => {
      const r = rng(900 + i);
      const pts = along(line, 18, r, 6);
      // taper: thin at the source, broad at the mouth
      const segs: { d: string; w: number }[] = [];
      const parts = 6;
      for (let k = 0; k < parts; k++) {
        const a = Math.floor((k / parts) * (pts.length - 1));
        const b = Math.floor(((k + 1) / parts) * (pts.length - 1));
        segs.push({ d: smoothOpen(pts.slice(a, b + 1)), w: 0.8 + k * 0.45 });
      }
      return segs;
    });

    // grid of the old surveyors
    return { coast, peaks, hillPath, trees: trees.join(""), rivers };
  }, []);

  const showRoute = variant === "campaign";
  const ink = faded ? 0.55 : 1;

  return (
    <svg className={`atlas atlas-${variant}`} viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <mask id="sea-lines">
          <rect width={MAP_W} height={MAP_H} fill="#000" />
          {[7, 6, 5, 4, 3, 2, 1].map((k) => (
            <g key={k}>
              <path d={g.coast} fill="none" stroke={`rgba(255,255,255,${(1 - k * 0.12).toFixed(2)})`} strokeWidth={k * 13 + 1.1} strokeLinejoin="round" />
              <path d={g.coast} fill="none" stroke="#000" strokeWidth={k * 13 - 0.6} strokeLinejoin="round" />
            </g>
          ))}
        </mask>
        <radialGradient id="atlas-stain" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#a8773c" stopOpacity="0" />
          <stop offset="0.7" stopColor="#a8773c" stopOpacity="0.08" />
          <stop offset="0.9" stopColor="#7a4e22" stopOpacity="0.18" />
          <stop offset="1" stopColor="#7a4e22" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="atlas-age" cx="0.5" cy="0.5" r="0.72">
          <stop offset="0.55" stopColor="#6b4218" stopOpacity="0" />
          <stop offset="0.85" stopColor="#6b4218" stopOpacity="0.22" />
          <stop offset="1" stopColor="#3a210c" stopOpacity="0.55" />
        </radialGradient>
        <linearGradient id="atlas-sea" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fa39a" stopOpacity="0.2" />
          <stop offset="1" stopColor="#7d948c" stopOpacity="0.14" />
        </linearGradient>
        {LABELS.filter((l) => l.path).map((l, i) => (
          <path key={i} id={`atlas-lp-${i}`} d={l.path} />
        ))}
      </defs>

      {/* the paper */}
      <rect width={MAP_W} height={MAP_H} fill={PAPER} />
      <rect width={MAP_W} height={MAP_H} fill="url(#parchment)" opacity={0.85} />
      <rect width={MAP_W} height={MAP_H} fill="url(#atlas-sea)" />

      <g opacity={ink}>
        {/* water lines about every shore, fading as they go out */}
        <rect width={MAP_W} height={MAP_H} fill={INK} mask="url(#sea-lines)" opacity={0.55} />
        {/* the land */}
        <path d={g.coast} fill={LAND} />
        <path d={g.coast} fill="url(#parchment)" opacity={0.5} />
        <path d={g.coast} fill="none" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />

        {/* surveyors' grid */}
        <g stroke={INK} strokeWidth={0.5} opacity={0.12}>
          {Array.from({ length: 15 }, (_, i) => (
            <line key={"v" + i} x1={(i + 1) * 100} y1={36} x2={(i + 1) * 100} y2={MAP_H - 36} />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <line key={"h" + i} x1={36} y1={(i + 1) * 100} x2={MAP_W - 36} y2={(i + 1) * 100} />
          ))}
        </g>

        {/* old roads */}
        <path d="M470 440 C520 470 560 500 640 500 C720 500 780 560 852 664 M852 664 C900 600 940 520 1000 470 M1000 470 C980 380 960 260 960 168 M760 236 C700 300 650 330 612 392" fill="none" stroke={INK} strokeWidth={1} strokeDasharray="1 5" strokeLinecap="round" opacity={0.7} />

        {/* rivers */}
        {g.rivers.map((segs, i) => (
          <g key={i} stroke={INK} fill="none" strokeLinecap="round">
            {segs.map((s, k) => (
              <path key={k} d={s.d} strokeWidth={s.w} />
            ))}
          </g>
        ))}

        {/* lake */}
        <path d="M924 566 q14 -12 34 -6 q20 4 14 16 q-10 10 -32 8 q-22 -4 -16 -18z" fill="#c9d1c6" stroke={INK} strokeWidth={1.1} />
        <path d="M934 570 h10 M950 566 h12 M944 576 h10" stroke={INK} strokeWidth={0.6} />

        <path d={g.hillPath} fill="none" stroke={INK} strokeWidth={0.9} strokeLinecap="round" />
        <path d={g.trees} fill={LAND} stroke={INK} strokeWidth={0.85} strokeLinejoin="round" />
        {g.peaks.map((p, i) => (
          <Peak key={i} x={p.x} y={p.y} w={p.w} h={p.h} r={rng(p.seed)} />
        ))}

        {/* towns that are not part of the tale */}
        {variant !== "campaign" &&
          Object.entries(PLACES).filter(([k]) => k !== "c2").map(([k, [x, y]]) => <Town key={k} x={x} y={y} s={0.9} />)}
        {variant !== "campaign" && (
          <g className="atlas-label" fill={INK}>
            {[
              ["Bantayan of Linde", PLACES.c1, 0, 26],
              ["Puerto Aureo", PLACES.c3, 58, 6],
              ["Sapiencia", PLACES.c4, 0, 26],
              ["Makiling", PLACES.c5, -44, 8],
              ["The Walled City", PLACES.c6, 0, -30],
            ].map(([t, p, dx, dy]) => (
              <text key={t as string} x={(p as P)[0] + (dx as number)} y={(p as P)[1] + (dy as number)} textAnchor="middle" fontSize={15}>
                {t as string}
              </text>
            ))}
          </g>
        )}

        {/* ships */}
        <Galleon x={1150} y={640} s={0.85} />
        <Galleon x={330} y={500} s={0.7} flip />
        <Outrigger x={980} y={760} s={0.9} />
        <Outrigger x={170} y={900} s={0.8} />

        {/* names */}
        {LABELS.map((l, i) => {
          const cls = `atlas-label${l.italic ? " italic" : ""}${l.red ? " sc" : ""}`;
          const fill = l.red ? RED : INK;
          if (l.path) {
            const idx = LABELS.filter((x) => x.path).indexOf(l);
            return (
              <text key={i} className={cls} fontSize={l.size} fill={fill} letterSpacing={l.spacing ?? 0} opacity={0.9}>
                <textPath href={`#atlas-lp-${idx}`} startOffset="50%" textAnchor="middle">
                  {l.t}
                </textPath>
              </text>
            );
          }
          return (
            <text key={i} className={cls} x={l.x} y={l.y} fontSize={l.size} fill={fill} letterSpacing={l.spacing ?? 0} textAnchor="middle" opacity={l.red ? 0.85 : 0.9}>
              {l.t}
            </text>
          );
        })}

        <Compass x={1440} y={190} r={92} />
        <Scale x={1310} y={600} />
      </g>

      {/* stains and the darkening of age */}
      <circle cx={210} cy={160} r={120} fill="url(#atlas-stain)" />
      <circle cx={1120} cy={640} r={90} fill="url(#atlas-stain)" opacity={0.7} />

      {showRoute ? children : null}

      {/* the border: a double rule, with letters and numbers for the grid */}
      <g opacity={ink}>
        <rect x={18} y={18} width={MAP_W - 36} height={MAP_H - 36} fill="none" stroke={INK} strokeWidth={2.4} />
        <rect x={30} y={30} width={MAP_W - 60} height={MAP_H - 60} fill="none" stroke={INK} strokeWidth={0.8} />
        <g className="atlas-label" fontSize={11} fill={INK} textAnchor="middle" opacity={0.7}>
          {Array.from({ length: 16 }, (_, i) => (
            <text key={"t" + i} x={i * 100 + 50} y={28}>
              {"ABCDEFGHIKLMNOPQ"[i]}
            </text>
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <text key={"l" + i} x={24} y={i * 100 + 54}>
              {i + 1}
            </text>
          ))}
        </g>
      </g>
      {!showRoute ? children : null}
      <rect width={MAP_W} height={MAP_H} fill="url(#atlas-age)" pointerEvents="none" />
    </svg>
  );
});

/** The tale's road, drawn in red ink as far as the traveler has come. */
export function routePath(ids: string[]): string {
  const pts = ids.map((id) => PLACES[id]);
  const r = rng(4242);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const mx = (ax + bx) / 2 + (r() - 0.5) * 80, my = (ay + by) / 2 + (r() - 0.5) * 60;
    d += ` Q${mx.toFixed(0)} ${my.toFixed(0)} ${bx} ${by}`;
  }
  return d;
}

export { Town as AtlasTown, INK as ATLAS_INK, RED as ATLAS_RED };
