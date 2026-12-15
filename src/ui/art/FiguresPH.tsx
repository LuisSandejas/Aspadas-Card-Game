// The Kapuluan card set, drawn after the manner of a hand coloured engraving:
// fine sepia line, hatching in the shadows and soft washes of colour. The
// figures are an homage to the peoples of the islands as the old Boxer Codex
// plates (c. 1590) remember them: putong head cloths, bahag, the kalasag
// shield, the kampilan, gold kamagi chains, pintados tattoos, the salakot and
// the bahay kubo. Every figure stands in a box of 200 by 200.
import type { Suit } from "../../engine/cards";
import { EmblemPaths } from "./Emblems";
import { VINTAGE } from "./palette";

type FigProps = { suit: Suit | "X" };
type P = [number, number];

export const INK_PH = "#2a1a0f";
const INK = INK_PH;
const OUT = 1.15;
const IN = 0.55;

const SKIN = "#b98a62";
const SKIN_F = "#c49470";
const HAIR = "#1d140e";
const GOLD = "#caa04a";
const WOOD = "#7d5531";
const BAMBOO = "#c2a366";
const IRON = "#a8a69c";
const LINEN = "#e6d8b8";
const TATTOO = "#24303a";

const th = (suit: Suit | "X") => VINTAGE[suit];

// ── Drawing helpers ─────────────────────────────────────────────────────────

/** A filled shape, modelled with light from the upper left, and inked. */
export function Form({ d, fill, vol = "x", w = OUT }: { d: string; fill: string; vol?: "x" | "y" | "r" | "none"; w?: number }) {
  return (
    <g>
      <path d={d} fill={fill} />
      {vol !== "none" && <path d={d} fill={`url(#vol-${vol})`} />}
      <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}

/** Fine engraved strokes. */
export function Ln({ d, w = IN, o = 0.85, c = INK }: { d: string; w?: number; o?: number; c?: string }) {
  return <path d={d} fill="none" stroke={c} strokeWidth={w} opacity={o} strokeLinecap="round" strokeLinejoin="round" />;
}

const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k];
const f = (p: P) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

/** Outline of a tapered limb from a to b, with a swell of muscle on one side. */
function limbPath(a: P, b: P, ra: number, rb: number, swell = 0.25, swell2 = 0.1): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const u: P = [dx / L, dy / L];
  const n: P = [-u[1], u[0]];
  const A1 = add(a, n, ra);
  const B1 = add(b, n, rb);
  const A2 = add(a, n, -ra);
  const B2 = add(b, n, -rb);
  const c1 = add(add(a, u, L * 0.33), n, ra * (1 + swell));
  const c2 = add(add(a, u, L * 0.7), n, rb * (1 + swell * 0.6));
  const c3 = add(add(a, u, L * 0.7), n, -rb * (1 + swell2 * 0.6));
  const c4 = add(add(a, u, L * 0.33), n, -ra * (1 + swell2));
  const e1 = add(B1, u, rb * 1.25);
  const e2 = add(B2, u, rb * 1.25);
  const s1 = add(A2, u, -ra * 1.1);
  const s2 = add(A1, u, -ra * 1.1);
  return `M${f(A1)} C${f(c1)} ${f(c2)} ${f(B1)} C${f(e1)} ${f(e2)} ${f(B2)} C${f(c3)} ${f(c4)} ${f(A2)} C${f(s1)} ${f(s2)} ${f(A1)} Z`;
}

/** Hatching along the shadowed (right hand) flank of a limb. */
function limbHatch(a: P, b: P, ra: number, rb: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const u: P = [dx / L, dy / L];
  let n: P = [-u[1], u[0]];
  if (n[0] < 0 || (n[0] === 0 && n[1] < 0)) n = [-n[0], -n[1]];
  return [0.6, 0.82]
    .map((k) => {
      const p1 = add(add(a, u, L * 0.12), n, ra * k);
      const p2 = add(add(a, u, L * 0.5), n, ((ra + rb) / 2) * (k + 0.08));
      const p3 = add(add(a, u, L * 0.88), n, rb * k);
      return `M${f(p1)} Q${f(p2)} ${f(p3)}`;
    })
    .join(" ");
}

function Limb({ a, b, ra, rb, fill = SKIN, swell = 0.25, swell2 = 0.1, hatch = true }: { a: P; b: P; ra: number; rb: number; fill?: string; swell?: number; swell2?: number; hatch?: boolean }) {
  return (
    <g>
      <Form d={limbPath(a, b, ra, rb, swell, swell2)} fill={fill} />
      {hatch && <Ln d={limbHatch(a, b, ra, rb)} w={0.4} o={0.4} />}
    </g>
  );
}

/** A closed hand, gripping, turned by angle degrees. */
function Fist({ x, y, a = 0, s = 1 }: { x: number; y: number; a?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
      <Form d="M-4.2 -3.2 C-2 -4.6 2.6 -4.4 4.4 -2.6 C5.4 -1 5.2 2 3.6 3.4 C1.4 4.8 -2.6 4.6 -4.2 3 C-5.2 1.4 -5.2 -1.6 -4.2 -3.2 Z" fill={SKIN_F} vol="r" />
      <Ln d="M1.2 -3.8 C2 -2 2 0 1.2 1.6 M3.2 -3 C3.8 -1.4 3.8 0.6 3.1 2.2 M-3.6 -2.4 C-1.8 -1.2 -0.4 -1.6 0.6 -3.2" w={0.5} o={0.8} />
    </g>
  );
}

/** A bare foot, toes pointing toward dir (1 right, -1 left). */
function Foot({ x, y, dir = 1, s = 1 }: { x: number; y: number; dir?: 1 | -1; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${dir * s} ${s})`}>
      <Form d="M-3.6 -4 C-4.4 0 -4.6 3 -3.8 4.6 C0 5.6 6 5.8 10.6 5 C12 4.4 11.6 3 10 2.4 C6.4 1.4 3.6 -0.4 3 -4 Z" fill={SKIN_F} vol="y" />
      <Ln d="M7 2.6 L7.4 5 M9 2.8 L9.4 5.2" w={0.45} o={0.7} />
    </g>
  );
}

/** A head in three quarter profile, facing right; mirrored by dir. Local units: about 26 tall. */
export function Head({ x, y, s = 1, dir = 1, fem = false, age = 0, mustache = false, beard = false, hair = "short", skin = SKIN, hairCol = HAIR, eye = INK, children }: { x: number; y: number; s?: number; dir?: 1 | -1; fem?: boolean; age?: number; mustache?: boolean; beard?: boolean; hair?: "short" | "long" | "knot" | "none"; skin?: string; hairCol?: string; eye?: string; children?: React.ReactNode }) {
  const face = "M-7.4 -9.6 C-9.4 -5 -9.4 1.6 -6.8 6.2 C-5 9.4 -1.4 11.8 2.2 11.8 C4.6 11.8 6.4 10.4 6.6 8.2 L6.9 6.6 C7.4 6.1 7.4 5.2 6.9 4.6 C7.2 4.1 7.1 3.4 6.7 3 L7.4 2.2 C8.3 1.6 8.9 0.9 8.6 0.2 L7.3 -2.6 C7.1 -3.6 7.2 -4.6 7.3 -5.4 C7.6 -8.4 6.6 -11.4 4 -13 C0.6 -15 -4.8 -14 -7.4 -9.6 Z";
  return (
    <g transform={`translate(${x} ${y}) scale(${dir * s} ${s})`}>
      {hair === "long" && <Form d="M-8.8 -8 C-12 -2 -12.4 8 -11 18 C-9 22 -5 22 -3.4 18 C-4.2 12 -4.6 6 -3.6 2 Z" fill={hairCol} vol="none" w={0.9} />}
      <Form d={face} fill={skin} vol="r" />
      {/* the shadowed cheek and jaw */}
      <Ln d="M-6.2 2.4 C-5.2 5.6 -3.2 8.4 -0.4 9.8 M-5.4 0.6 C-4.6 3.4 -3 6 -0.8 7.6 M-4.4 -1 C-3.8 1 -2.6 3 -1.2 4.4" w={0.4} o={0.5} />
      {/* ear */}
      <Form d="M-4.2 -2.6 C-6.2 -3.4 -7 -0.6 -6.4 1.4 C-5.8 3 -4.4 3.4 -3.6 2.6 C-3.2 1 -3.2 -1 -4.2 -2.6 Z" fill={skin} vol="none" w={0.7} />
      <Ln d="M-5.2 -1.4 C-5.8 0 -5.4 1.4 -4.6 2" w={0.4} />
      {/* brow, eye and lid */}
      <Ln d="M1.4 -5.6 C3 -6.6 5.2 -6.6 6.8 -5.4" w={fem ? 0.6 : 0.9} o={0.95} />
      <path d="M2.2 -2.8 C3.2 -3.9 4.8 -4 6 -3.1 C5 -2.3 3.4 -2.1 2.2 -2.8 Z" fill="#efe3cb" stroke={INK} strokeWidth={0.55} />
      <circle cx={4.4} cy={-2.95} r={0.85} fill={eye} />
      <Ln d="M2 -3 C3.2 -4.3 5 -4.4 6.3 -3.2" w={0.75} o={1} />
      {fem && <Ln d="M5.8 -3.4 L6.9 -4.2 M5.2 -3.8 L6 -4.7" w={0.4} />}
      {/* nostril and mouth */}
      <Ln d="M6.2 0.6 C6.8 0.9 7.4 0.6 7.6 0.1" w={0.5} />
      <path d="M4.4 4.1 C5.2 3.8 6.1 3.8 6.8 4.2 C6.1 4.7 5.2 4.7 4.4 4.1 Z" fill={fem ? "#9a4535" : "#8a4a38"} opacity={0.85} />
      <Ln d="M4.2 4.2 C5.2 4.4 6.1 4.4 6.9 4.2" w={0.55} />
      {beard && <Form d="M-5.6 4 C-4.6 8.6 -1 12.6 2.4 12.6 C5 12.6 6.8 11 7 8.4 L6.8 5.4 C5.6 6 4.4 6 3.6 5.2 C1.8 6.4 -1.6 6 -3.6 2.6 Z" fill={hairCol} vol="none" w={0.7} />}
      {mustache && <Ln d="M4.4 3.2 C5.4 2.9 6.4 3 7.1 3.4 M4.4 3.2 C3.6 3.6 3.2 4.4 3.2 5.2" w={0.7} />}
      {age > 0 && <Ln d="M1.6 -0.8 C2.6 0.4 2.8 1.6 2.4 2.8 M2.2 -7.4 C3.8 -8 5.4 -8 6.4 -7.6 M-0.4 -1.6 C0 -0.4 0.2 0.6 0 1.4" w={0.4} o={0.7} />}
      {/* hair */}
      {hair === "short" && <Form d="M-7.6 -9 C-6 -14.4 2 -15.8 5.6 -12.6 C6.6 -11.6 7.2 -10.4 7.2 -9 C4.6 -10.4 1 -10.8 -1.6 -9.6 C-3.4 -8.6 -4 -6.4 -4.4 -3.8 C-6 -5.2 -7.2 -7 -7.6 -9 Z" fill={hairCol} vol="none" w={0.8} />}
      {(hair === "long" || hair === "knot") && <Form d="M-8.2 -7.4 C-8 -14.6 2 -16.6 6 -12.4 C6.8 -11.4 7.3 -10.2 7.4 -8.8 C4.6 -10.6 0.6 -11 -2 -9.6 C-3.6 -8.4 -4 -6 -4.2 -3.4 C-6 -3.4 -7.8 -5 -8.2 -7.4 Z" fill={hairCol} vol="none" w={0.8} />}
      {hair === "knot" && (
        <g>
          <Form d="M-8.6 -11.4 C-13.4 -12.6 -15.4 -7.6 -12.6 -5 C-10.6 -3.4 -7.6 -4.2 -7 -6.8 C-6.8 -8.8 -7.4 -10.4 -8.6 -11.4 Z" fill={hairCol} vol="none" w={0.8} />
          <Ln d="M-12.4 -9.4 C-11 -10.4 -9.2 -10 -8.4 -8.6 M-12.6 -7 C-11.2 -7.8 -9.4 -7.4 -8.4 -6.2" c="#6b5a48" w={0.45} o={0.9} />
          <path d="M-14.8 -10.6 L-6.6 -5.6" stroke={GOLD} strokeWidth={1.1} strokeLinecap="round" />
        </g>
      )}
      {hair !== "none" && <Ln d="M-3 -11.6 C-0.6 -12.6 2.4 -12.6 4.8 -11.4 M-5.6 -9.4 C-3.6 -11 -1.4 -11.6 1 -11.6" c="#5a4a3c" w={0.4} o={0.9} />}
      {children}
    </g>
  );
}

/** The putong, a cloth wound about the head. In the head's own units. */
export function Putong({ color, gold = false, tail = true }: { color: string; gold?: boolean; tail?: boolean }) {
  return (
    <g>
      {tail && <Form d="M-8 -9.4 C-12.6 -9.4 -16.4 -6 -18.4 -1 C-17 -1.6 -15.4 -2.6 -14 -2.8 C-14.8 -0.6 -15 1.6 -14.6 3.6 C-12.6 0 -10.2 -3.6 -7.4 -5.6 Z" fill={color} w={0.9} />}
      <Form d="M-9.2 -6.6 C-10.4 -12.4 -6 -17.4 0 -17.6 C5.4 -17.8 8.6 -14 8.2 -8 C5.6 -9.4 2.6 -10 -0.4 -9.8 C-3.6 -9.6 -6.6 -8.6 -9.2 -6.6 Z" fill={color} />
      <Ln d="M-8.6 -9.4 C-4.6 -12.6 2.4 -13 7.8 -10.6 M-7.4 -12.6 C-3.6 -15.2 2 -15.6 6.6 -13.8 M-5 -15.4 C-1.6 -16.8 2.2 -16.8 5 -15.8" w={0.5} o={0.75} />
      <Ln d="M-6 -11.4 C-3 -12.6 0 -12.6 2.2 -12.2 M-3 -14.2 C-0.6 -15 1.8 -15 3.6 -14.6" c="#fff" w={0.6} o={0.35} />
      {gold && <path d="M-9 -7.6 C-4 -10.4 3 -10.6 8.2 -8.6" fill="none" stroke={GOLD} strokeWidth={1.5} />}
      {gold && <circle cx={1.2} cy={-10.2} r={1.6} fill={GOLD} stroke={INK} strokeWidth={0.5} />}
    </g>
  );
}

/** The salakot, the wide hat of the fields. In the head's own units. */
export function Salakot() {
  return (
    <g>
      <Form d="M-25 -5.2 C-12 -16 -4 -21 1 -23.6 C6 -21 14 -16 26 -5.6 C14 -2.6 -12 -2.2 -25 -5.2 Z" fill="#c9a865" vol="x" />
      <Ln d="M1 -23.6 L-21 -5.6 M1 -23.6 L-14 -4.6 M1 -23.6 L-7 -4 M1 -23.6 L0 -3.8 M1 -23.6 L7 -3.9 M1 -23.6 L14 -4.3 M1 -23.6 L21 -5.2" w={0.4} o={0.7} />
      <Ln d="M-19 -8.4 C-6 -6 8 -6 20 -8.6 M-12 -12.6 C-4 -11 6 -11 13 -12.8 M-5.6 -17.2 C-2 -16.4 4 -16.4 7.4 -17.4" w={0.45} o={0.75} />
      <Form d="M-1 -23.4 L1 -27.6 L3 -23.4 Z" fill={GOLD} vol="none" w={0.6} />
      <path d="M-25 -5.2 C-12 -2.2 14 -2.6 26 -5.6 C14 -0.6 -12 -0.4 -25 -5.2 Z" fill={INK} opacity={0.35} />
    </g>
  );
}

/** A crown of sampaguita blossoms. In the head's own units. */
export function Sampaguita() {
  const pts: P[] = [[-8.6, -7], [-7.8, -10], [-6, -12.6], [-3.4, -14.2], [-0.4, -14.8], [2.6, -14.2], [5, -12.6], [6.8, -10.4]];
  return (
    <g>
      <path d="M-9 -6.6 C-8 -12 -4 -15.2 0 -15.2 C3.6 -15.2 6.4 -13 7.4 -9.6" fill="none" stroke="#4d5a2c" strokeWidth={1.1} />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <path d={`M${x - 1.6} ${y} L${x} ${y - 1.6} L${x + 1.6} ${y} L${x} ${y + 1.6} Z`} fill="#f6f0dc" stroke={INK} strokeWidth={0.4} />
          {i % 2 === 0 && <path d={`M${x + 1.4} ${y + 1} q2 1 3 -0.4 q-1.4 -1 -3 0.4z`} fill="#5d6b34" stroke={INK} strokeWidth={0.3} />}
        </g>
      ))}
    </g>
  );
}

/** Loops of gold kamagi chain about the throat. */
export function Kamagi({ x, y, w = 14, n = 3 }: { x: number; y: number; w?: number; n?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const dy = i * 3.6;
        const d = `M${x - w / 2 - i} ${y + dy * 0.2} C${x - w / 3} ${y + 6 + dy} ${x + w / 3} ${y + 6 + dy} ${x + w / 2 + i} ${y + dy * 0.2}`;
        return (
          <g key={i}>
            <path d={d} fill="none" stroke={INK} strokeWidth={2.2} opacity={0.65} />
            <path d={d} fill="none" stroke={GOLD} strokeWidth={1.5} strokeDasharray="1.2 0.7" />
          </g>
        );
      })}
    </g>
  );
}

/** A torso, from the neck down to the hips. */
function torsoPath(n: P, sl: P, sr: P, wl: P, wr: P, hl: P, hr: P): string {
  return `M${n[0] - 4} ${n[1]} C${n[0] - 7} ${n[1] + 2} ${sl[0] + 4} ${sl[1] - 2} ${f(sl)} C${sl[0] - 3} ${sl[1] + 6} ${sl[0] - 1} ${sl[1] + 18} ${wl[0] + 1} ${wl[1] - 8} C${wl[0]} ${wl[1] - 3} ${wl[0]} ${wl[1]} ${f(wl)} C${wl[0] - 1.6} ${wl[1] + 4} ${hl[0] - 0.6} ${hl[1] - 3} ${f(hl)} L${f(hr)} C${hr[0] + 0.6} ${hr[1] - 3} ${wr[0] + 1.6} ${wr[1] + 4} ${f(wr)} C${wr[0]} ${wr[1] - 3} ${wr[0]} ${wr[1] - 8} ${wr[0] - 1} ${wr[1] - 10} C${sr[0] + 1} ${sr[1] + 18} ${sr[0] + 3} ${sr[1] + 6} ${f(sr)} C${sr[0] - 4} ${sr[1] - 2} ${n[0] + 7} ${n[1] + 2} ${n[0] + 4} ${n[1]} Z`;
}

/** Pintados: the tattooed patterns of the Visayan warriors, in fine blue black. */
export function Pintados({ d }: { d: string }) {
  return <path d={d} fill="none" stroke={TATTOO} strokeWidth={0.7} opacity={0.7} strokeLinecap="round" strokeLinejoin="round" />;
}

/** A spear of bamboo with an iron head. */
function Sibat({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const L = Math.hypot(x2 - x1, y2 - y1);
  return (
    <g transform={`translate(${x1} ${y1}) rotate(${a})`}>
      <rect x={0} y={-1.6} width={L - 16} height={3.2} fill={BAMBOO} stroke={INK} strokeWidth={0.8} />
      {Array.from({ length: Math.floor((L - 20) / 22) }, (_, i) => (
        <path key={i} d={`M${14 + i * 22} -1.8 L${14 + i * 22} 1.8`} stroke={INK} strokeWidth={0.7} />
      ))}
      <path d={`M${L - 17} -1.6 L${L - 15} -2.2 L${L - 15} 2.2 L${L - 17} 1.6 Z`} fill="#6b4a2a" stroke={INK} strokeWidth={0.6} />
      <Form d={`M${L - 15} -2.4 C${L - 9} -4.6 ${L - 3} -2.6 ${L + 2} 0 C${L - 3} 2.6 ${L - 9} 4.6 ${L - 15} 2.4 Z`} fill={IRON} vol="y" w={0.8} />
      <Ln d={`M${L - 14} 0 L${L} 0`} w={0.4} />
    </g>
  );
}

/** The kalasag, a tall shield of light wood with forked ends. */
function Kalasag({ x, y, h = 92, w = 28, suit, tilt = 0 }: { x: number; y: number; h?: number; w?: number; suit: Suit | "X"; tilt?: number }) {
  const t = th(suit);
  const hh = h / 2;
  const hw = w / 2;
  const d = `M${-hw} ${-hh + 9} L${-hw - 3} ${-hh} L${-3.5} ${-hh + 7} L0 ${-hh + 2} L3.5 ${-hh + 7} L${hw + 3} ${-hh} L${hw} ${-hh + 9} C${hw + 1} 0 ${hw + 1} 0 ${hw} ${hh - 9} L${hw + 3} ${hh} L3.5 ${hh - 7} L0 ${hh - 2} L-3.5 ${hh - 7} L${-hw - 3} ${hh} L${-hw} ${hh - 9} C${-hw - 1} 0 ${-hw - 1} 0 ${-hw} ${-hh + 9} Z`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <Form d={d} fill={WOOD} vol="x" />
      <Ln d={`M${-hw + 4} ${-hh + 12} C${-hw + 5} -10 ${-hw + 3} 10 ${-hw + 4} ${hh - 12} M${hw - 5} ${-hh + 12} C${hw - 4} -8 ${hw - 6} 12 ${hw - 5} ${hh - 12} M-2 ${-hh + 10} C-1 -4 -3 6 -2 ${hh - 10}`} c="#3e2814" w={0.45} o={0.8} />
      <rect x={-hw + 4} y={-hh + 16} width={w - 8} height={h - 32} fill={t.main} opacity={0.82} stroke={INK} strokeWidth={0.7} />
      {[-0.32, 0, 0.32].map((k) => (
        <path key={k} d={`M${-hw + 6} ${hh * k * 1.6 - 4} L0 ${hh * k * 1.6 + 3} L${hw - 6} ${hh * k * 1.6 - 4}`} fill="none" stroke={t.light} strokeWidth={1.2} opacity={0.9} />
      ))}
      <g transform="translate(0 -22) scale(0.22)">
        <EmblemPaths suit={suit} fill={t.light} light={t.light} stroke={INK} />
      </g>
      {/* rattan lashings */}
      {[-hh + 13, hh - 13].map((yy) => (
        <path key={yy} d={`M${-hw + 1} ${yy} L${hw - 1} ${yy}`} stroke="#d8c08a" strokeWidth={2} />
      ))}
    </g>
  );
}

/** The kampilan: a long single edged sword, its tip forked. */
function Kampilan({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const L = Math.hypot(x2 - x1, y2 - y1);
  return (
    <g transform={`translate(${x1} ${y1}) rotate(${a})`}>
      <Form d="M-6 -2.2 L18 -2.4 L18 2.4 L-6 2.2 C-9 3 -12 6 -13 8 C-12.4 4 -11 2 -10 0 C-11 -2 -12.4 -4 -13 -8 C-12 -6 -9 -3 -6 -2.2 Z" fill="#5a3a20" vol="y" w={0.8} />
      <Ln d="M0 -2.3 L0 2.3 M6 -2.4 L6 2.4 M12 -2.4 L12 2.4" w={0.5} c={GOLD} o={1} />
      <rect x={17} y={-4.6} width={3} height={9.2} fill={GOLD} stroke={INK} strokeWidth={0.7} />
      <Form d={`M20 -2.6 L${L - 10} -3.6 C${L - 6} -4.2 ${L - 2} -6 ${L} -7.6 C${L - 1.4} -4.4 ${L - 2.6} -2 ${L - 3} 0 L${L + 1} 2.4 L${L - 8} 3.4 L20 2.6 Z`} fill="#d6d3c8" vol="y" w={0.8} />
      <Ln d={`M22 -0.6 L${L - 12} -1.2`} w={0.45} o={0.7} />
      <Ln d={`M30 -1.8 L${L - 16} -2.6`} c="#fff" w={0.5} o={0.6} />
    </g>
  );
}

/** A woven skirt (patadyong) banded in the colours of the house. */
function Patadyong({ d, color, band, bands }: { d: string; color: string; band: string; bands: string }) {
  return (
    <g>
      <Form d={d} fill={color} vol="x" />
      <Ln d={bands} c={band} w={2.2} o={0.75} />
      <Ln d={bands} w={0.4} o={0.6} />
    </g>
  );
}

function Ground({ x = 100, w = 64 }: { x?: number; w?: number }) {
  return (
    <g>
      <ellipse cx={x} cy={190} rx={w} ry={7} fill={INK} opacity={0.12} />
      <Ln d={`M${x - w} 190 L${x - w * 0.4} 190 M${x - w * 0.8} 193 L${x + w * 0.2} 193 M${x - w * 0.3} 196 L${x + w * 0.7} 196 M${x + w * 0.1} 190 L${x + w} 190`} w={0.5} o={0.45} />
    </g>
  );
}

const Neck = ({ y = 36 }: { y?: number }) => <Form d={`M95.5 ${y} L95.5 ${y + 12} C98 ${y + 14} 102 ${y + 14} 104.5 ${y + 12} L104.5 ${y} Z`} fill={SKIN} vol="x" />;

// ── Tier I · Timawa, the freemen of the barangay ────────────────────────────
export function Timawa({ suit }: FigProps) {
  const t = th(suit);
  return (
    <g>
      <Ground />
      {/* far arm, bearing the shield */}
      <Limb a={[74, 82]} b={[76, 104]} ra={4.2} rb={3.2} />
      <Limb a={[85, 54]} b={[74, 82]} ra={5.6} rb={4.2} />
      {/* legs */}
      <Limb a={[89, 146]} b={[86, 182]} ra={5} rb={3} swell={0.4} />
      <Limb a={[93, 108]} b={[89, 146]} ra={7.6} rb={5} swell={0.3} />
      <Foot x={86} y={184} dir={1} />
      <Limb a={[111, 146]} b={[114, 182]} ra={5} rb={3} swell={0.4} />
      <Limb a={[107, 108]} b={[111, 146]} ra={7.6} rb={5} swell={0.3} />
      <Foot x={114} y={184} dir={1} />
      <Pintados d="M84 154 C88 156 92 156 94 154 M84 160 C88 162 92 162 94 160 M109 154 C112 156 115 156 117 154 M109 160 C112 162 115 162 117 160 M88 120 L92 126 L88 132 M108 120 L112 126 L108 132" />
      {/* torso */}
      <Form d={torsoPath([100, 46], [85, 53], [115, 53], [90, 94], [111, 94], [88, 106], [113, 106])} fill={SKIN} vol="x" />
      <Ln d="M92 62 C96 66 104 66 108 62 M100 66 L100 90 M93 74 C96 76 98 76 99 74 M101 74 C102 76 104 76 107 74 M94 82 C97 84 99 84 100 82" w={0.45} o={0.55} />
      <Pintados d="M88 58 C92 64 98 68 100 68 C102 68 108 64 112 58 M89 62 C93 68 98 71 100 71 C102 71 107 68 111 62 M96 74 L100 80 L104 74 M96 80 L100 86 L104 80" />
      {/* bahag */}
      <Form d="M87 100 C96 104 106 104 114 100 L114 110 C106 113 95 113 87 110 Z" fill={t.main} />
      <Form d="M95 110 C95 120 94 128 93 134 L106 134 C105 128 104 120 104 110 Z" fill={t.main} />
      <Ln d="M97 114 L96 132 M100 113 L100 133 M103 114 L104 132" w={0.45} o={0.6} />
      <Ln d="M88 104 C96 107 106 107 113 104" c={t.light} w={1.2} o={0.8} />
      <Neck />
      <Head x={100} y={32} s={0.86} hair="short">
        <Putong color={t.main} />
      </Head>
      {/* the shield, before the far side */}
      <Kalasag x={70} y={112} suit={suit} tilt={-4} />
      <Fist x={74} y={98} a={-80} s={0.95} />
      {/* spear and near arm */}
      <Sibat x1={136} y1={192} x2={140} y2={4} />
      <Limb a={[127, 80]} b={[137, 72]} ra={4.4} rb={3.2} swell={0.15} />
      <Limb a={[115, 54]} b={[127, 80]} ra={5.8} rb={4.4} />
      <Pintados d="M117 62 C120 62 123 64 124 66 M119 68 C122 68 124 70 125 72" />
      <Fist x={138} y={72} a={-95} />
    </g>
  );
}

// ── Tier II · Mamamana, the archers of the coast ────────────────────────────
export function Mamamana({ suit }: FigProps) {
  const t = th(suit);
  return (
    <g>
      <Ground x={100} w={70} />
      {/* quiver of bamboo on the back */}
      <g transform="translate(80 70) rotate(-24)">
        <Form d="M-5 -30 L5 -30 L6 22 L-6 22 Z" fill={BAMBOO} vol="x" />
        <Ln d="M-5.4 -14 L5.4 -14 M-5.8 2 L5.8 2 M-6 16 L6 16" w={0.6} />
        {[-3, 0, 3].map((k) => (
          <g key={k}>
            <path d={`M${k} -30 L${k} -42`} stroke={INK} strokeWidth={0.8} />
            <path d={`M${k} -42 l-2.2 4 M${k} -42 l2.2 4`} stroke="#7a2c20" strokeWidth={1.2} />
          </g>
        ))}
      </g>
      {/* legs, braced */}
      <Limb a={[84, 144]} b={[74, 180]} ra={5} rb={3} swell={0.4} />
      <Limb a={[95, 108]} b={[84, 144]} ra={7.4} rb={5} swell={0.3} />
      <Foot x={74} y={182} dir={1} />
      <Limb a={[118, 144]} b={[126, 180]} ra={5} rb={3} swell={0.4} />
      <Limb a={[106, 108]} b={[118, 144]} ra={7.4} rb={5} swell={0.3} />
      <Foot x={126} y={182} dir={1} />
      <Pintados d="M79 156 C82 158 86 158 88 156 M120 156 C123 158 126 158 128 156" />
      {/* torso, turned toward the mark */}
      <Form d={torsoPath([99, 46], [86, 53], [113, 52], [91, 94], [110, 94], [89, 106], [112, 106])} fill={SKIN} vol="x" />
      <Ln d="M93 62 C96 65 103 65 107 61 M100 66 L101 90" w={0.45} o={0.55} />
      <Pintados d="M90 60 C94 66 100 69 106 66 M91 64 C95 70 100 72 106 70" />
      {/* bahag */}
      <Form d="M88 100 C96 104 106 104 113 100 L113 110 C105 113 96 113 88 110 Z" fill={t.main} />
      <Form d="M96 110 C96 118 97 126 98 132 L108 130 C106 124 105 118 104 110 Z" fill={t.main} />
      {/* bow arm, outstretched */}
      <Limb a={[130, 52]} b={[148, 50]} ra={4} rb={3} swell={0.15} />
      <Limb a={[111, 54]} b={[130, 52]} ra={5.4} rb={4} />
      {/* the bow */}
      <Form d="M146 0 C162 18 164 82 146 104 C150 82 152 24 146 0 Z" fill={WOOD} vol="x" w={0.9} />
      <path d="M146 1 L100 42 L146 103" fill="none" stroke={INK} strokeWidth={0.6} />
      <Fist x={150} y={50} a={-90} />
      {/* the arrow */}
      <path d="M96 42 L168 44" stroke={INK} strokeWidth={1.2} />
      <path d="M168 44 L162 41 L162 47 Z" fill={IRON} stroke={INK} strokeWidth={0.6} />
      <path d="M98 42 l-6 -3 M98 42 l-6 3 M102 42 l-6 -3 M102 42 l-6 3" stroke="#7a2c20" strokeWidth={1} />
      <Neck />
      <Head x={100} y={32} s={0.86} hair="long">
        <Putong color={t.deep} tail={false} />
      </Head>
      {/* drawing arm, elbow high */}
      <Limb a={[78, 48]} b={[98, 42]} ra={4.2} rb={3.2} swell={0.15} />
      <Limb a={[90, 54]} b={[78, 48]} ra={5.6} rb={4.2} />
      <Fist x={99} y={42} a={0} s={0.95} />
    </g>
  );
}

// ── Tier III · Bagani, the champions proven in war ──────────────────────────
export function Bagani({ suit }: FigProps) {
  const red = "#8e2a1e";
  return (
    <g>
      <Ground x={100} w={70} />
      {/* far arm and the kalasag */}
      <Limb a={[72, 76]} b={[70, 98]} ra={4.6} rb={3.4} />
      <Limb a={[86, 54]} b={[72, 76]} ra={6} rb={4.6} />
      {/* legs, striding */}
      <Limb a={[84, 144]} b={[76, 180]} ra={5.4} rb={3.2} swell={0.42} />
      <Limb a={[94, 108]} b={[84, 144]} ra={8} rb={5.4} swell={0.32} />
      <Foot x={76} y={182} dir={1} />
      <Limb a={[121, 142]} b={[123, 180]} ra={5.4} rb={3.2} swell={0.42} />
      <Limb a={[107, 108]} b={[121, 142]} ra={8} rb={5.4} swell={0.32} />
      <Foot x={123} y={182} dir={1} />
      <Pintados d="M79 152 C82 154 86 154 89 152 M79 158 C82 160 86 160 88 158 M118 152 C121 154 125 154 127 152 M118 158 C121 160 125 160 127 158" />
      {/* torso in a coat of horn plates */}
      <Form d={torsoPath([100, 46], [85, 53], [116, 53], [90, 94], [112, 94], [88, 106], [114, 106])} fill={SKIN} vol="x" />
      <g>
        <Form d="M86 58 C92 54 110 54 115 58 L113 98 C104 101 96 101 89 98 Z" fill="#6a5a3c" vol="x" />
        {[62, 70, 78, 86, 94].map((y) => (
          <g key={y}>
            <Ln d={`M88 ${y} L113 ${y}`} w={0.6} o={0.9} />
            {[90, 95, 100, 105, 110].map((x) => (
              <path key={x} d={`M${x} ${y - 7.6} L${x + 4.6} ${y - 7.6} L${x + 4.6} ${y - 1.2} C${x + 3.4} ${y} ${x + 1.2} ${y} ${x} ${y - 1.2} Z`} fill="#d4c39a" opacity={0.55} stroke={INK} strokeWidth={0.35} />
            ))}
          </g>
        ))}
        <path d="M86 58 C92 54 110 54 115 58 L113 98 C104 101 96 101 89 98 Z" fill="url(#vol-x)" />
      </g>
      {/* red bahag and sash, the colour only the proven may wear */}
      <Form d="M87 98 C96 102 106 102 115 98 L115 110 C106 113 95 113 87 110 Z" fill={red} />
      <Form d="M96 110 C96 120 95 128 94 136 L107 136 C106 128 105 120 105 110 Z" fill={red} />
      <Ln d="M98 114 L97 134 M101 113 L101 135 M104 114 L105 134" w={0.45} o={0.6} />
      <Ln d="M88 103 C96 106 106 106 114 103" c={GOLD} w={1.2} o={0.9} />
      <Neck />
      <Head x={100} y={32} s={0.86} hair="long" age={1}>
        <Putong color={red} gold />
      </Head>
      <Kalasag x={66} y={112} suit={suit} tilt={-8} h={96} />
      <Fist x={70} y={98} a={-80} />
      {/* sword arm raised */}
      <Kampilan x1={138} y1={36} x2={86} y2={2} />
      <Limb a={[134, 50]} b={[140, 34]} ra={4.6} rb={3.4} swell={0.15} />
      <Limb a={[116, 54]} b={[134, 50]} ra={6.2} rb={4.6} />
      <Fist x={140} y={33} a={-45} />
      <Pintados d="M120 50 C123 48 126 48 129 50 M121 56 C124 54 127 54 130 56" />
    </g>
  );
}

// ── Jack · Babaylan, the healer and seer ────────────────────────────────────
export function Babaylan({ suit }: FigProps) {
  const t = th(suit);
  return (
    <g>
      <Ground />
      {/* smoke of the offering */}
      <g opacity={0.6}>
        <Ln d="M106 82 C98 70 114 62 106 50 C100 40 112 30 108 18 C106 10 112 4 118 0" w={1} o={0.5} />
        <Ln d="M110 82 C118 70 104 60 114 48 C120 40 110 30 116 20" w={0.7} o={0.4} />
      </g>
      {/* the long patadyong */}
      <Patadyong d="M86 92 C80 120 79 160 80 184 L122 184 C123 160 121 120 115 92 Z" color={t.main} band={t.light} bands="M82 150 C94 153 108 153 121 150 M81 160 C94 163 108 163 122 160 M81 176 C94 179 108 179 122 176" />
      <Ln d="M92 100 C90 130 90 160 91 182 M104 100 C105 130 105 160 106 182 M112 100 C114 130 115 160 116 182" w={0.45} o={0.55} />
      <Foot x={94} y={186} dir={1} s={0.9} />
      <Foot x={110} y={186} dir={1} s={0.9} />
      {/* baro, the blouse of fine cloth */}
      <Form d={torsoPath([100, 46], [87, 54], [113, 54], [90, 90], [111, 90], [86, 96], [115, 96])} fill={LINEN} vol="x" />
      <Ln d="M95 60 C97 70 97 80 95 92 M105 60 C104 70 104 80 106 92" w={0.45} o={0.55} />
      <Neck />
      <Kamagi x={100} y={48} w={14} n={2} />
      <Head x={100} y={32} s={0.84} fem hair="long" age={1}>
        <Sampaguita />
      </Head>
      {/* arms, cradling the bowl */}
      <Limb a={[86, 80]} b={[96, 90]} ra={3.8} rb={3} />
      <Limb a={[88, 56]} b={[86, 80]} ra={5.4} rb={4} fill={LINEN} hatch={false} />
      <Limb a={[119, 78]} b={[110, 90]} ra={3.8} rb={3} />
      <Limb a={[113, 56]} b={[119, 78]} ra={5.4} rb={4} fill={LINEN} hatch={false} />
      <Form d="M90 86 C92 96 118 96 120 86 Z" fill={WOOD} vol="x" />
      <ellipse cx={105} cy={86} rx={15} ry={3} fill="#4a3020" stroke={INK} strokeWidth={0.9} />
      <path d="M98 85 q3 -3 6 0 q3 -3 6 0" fill="none" stroke="#5d6b34" strokeWidth={1.2} />
      <Fist x={96} y={90} a={20} s={0.85} />
      <Fist x={112} y={90} a={160} s={0.85} />
    </g>
  );
}

// ── Queen · Dayang, lady of the maginoo ─────────────────────────────────────
export function Dayang({ suit }: FigProps) {
  const t = th(suit);
  return (
    <g>
      <Ground />
      <Patadyong d="M87 92 C82 120 81 160 82 184 L122 184 C123 160 121 120 115 92 Z" color={t.deep} band={GOLD} bands="M83 112 C95 115 108 115 120 112 M82 140 C95 143 108 143 121 140 M82 168 C95 171 108 171 122 168" />
      <Ln d="M93 98 C91 130 91 160 92 182 M105 98 C106 130 106 160 107 182 M113 98 C115 130 116 160 117 182" w={0.45} o={0.55} />
      <Foot x={96} y={186} dir={1} s={0.9} />
      <Foot x={112} y={186} dir={1} s={0.9} />
      {/* far arm, resting at the hip */}
      <Limb a={[80, 78]} b={[90, 92]} ra={4} rb={3.2} fill={t.main} hatch={false} />
      <Limb a={[88, 56]} b={[80, 78]} ra={5.4} rb={4} fill={t.main} hatch={false} />
      <Fist x={91} y={93} a={40} s={0.85} />
      {/* baro of rich cloth with a gold edge */}
      <Form d={torsoPath([100, 46], [87, 54], [113, 54], [90, 90], [111, 90], [87, 96], [114, 96])} fill={t.main} vol="x" />
      <Ln d="M100 50 L100 94" c={GOLD} w={1.4} o={0.9} />
      <Ln d="M94 60 C96 70 96 80 94 92 M106 60 C105 70 105 80 107 92" w={0.45} o={0.55} />
      <Neck />
      <Kamagi x={100} y={47} w={16} n={4} />
      <Head x={100} y={32} s={0.84} fem hair="knot">
        <circle cx={-3.6} cy={1.6} r={1.5} fill={GOLD} stroke={INK} strokeWidth={0.4} />
        <circle cx={-3.6} cy={4.4} r={1} fill={GOLD} stroke={INK} strokeWidth={0.4} />
      </Head>
      {/* near arm, the kris held low */}
      <Limb a={[121, 80]} b={[124, 100]} ra={3.8} rb={3} />
      <Limb a={[113, 56]} b={[121, 80]} ra={5.4} rb={4} fill={t.main} hatch={false} />
      <g transform="translate(124 102) rotate(96)">
        <Form d="M-6 -2 L4 -2 L4 2 L-6 2 C-8 2 -9 0 -8 -2 Z" fill="#5a3a20" vol="none" w={0.7} />
        <Form d="M4 -2.4 C10 -4 12 0 18 -2 C24 -4 26 0 32 -1.6 C36 -2 40 -1 44 0 C40 1.4 36 2.4 32 2 C26 3 24 5 18 3 C12 4.4 10 2 4 2.4 Z" fill="#cfcbbd" vol="y" w={0.7} />
      </g>
      <Fist x={124} y={101} a={0} s={0.85} />
    </g>
  );
}

// ── King · Datu, lord of the barangay ───────────────────────────────────────
export function Datu({ suit }: FigProps) {
  const t = th(suit);
  return (
    <g>
      <Ground w={74} />
      {/* the payong, the parasol of honour */}
      <path d="M74 192 L74 14" stroke={INK} strokeWidth={2.6} />
      <path d="M74 192 L74 14" stroke={WOOD} strokeWidth={1.4} />
      <Form d="M28 22 C40 2 108 -4 122 18 C112 16 102 20 96 18 C88 22 80 22 74 20 C66 22 58 22 52 20 C44 22 36 22 28 22 Z" fill="#8e2a1e" vol="x" />
      <Ln d="M74 0 L32 21 M74 0 L52 20 M74 0 L74 20 M74 0 L96 18 M74 0 L118 17" w={0.5} o={0.6} />
      <path d="M28 22 C36 22 44 22 52 20 C58 22 66 22 74 20 C80 22 88 22 96 18 C102 20 112 16 122 18" fill="none" stroke={GOLD} strokeWidth={1.4} />
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M${31 + i * 6.6} ${21.4 - Math.sin((i / 13) * Math.PI) * 2} l0 4`} stroke={GOLD} strokeWidth={0.9} />
      ))}
      {/* the carved seat */}
      <Form d="M68 120 L132 120 L134 128 L66 128 Z" fill={WOOD} vol="y" />
      <Form d="M70 128 L74 186 L80 186 L78 128 Z M122 128 L120 186 L126 186 L130 128 Z" fill={WOOD} vol="x" />
      <Ln d="M72 124 C80 121 88 127 96 124 C104 121 112 127 120 124 C124 123 128 124 131 125" c={GOLD} w={0.8} o={0.9} />
      {/* legs, seated */}
      <Limb a={[124, 124]} b={[122, 170]} ra={5.6} rb={3.4} swell={0.4} />
      <Limb a={[96, 118]} b={[124, 124]} ra={8.4} rb={5.8} />
      <Foot x={122} y={172} dir={1} />
      <Limb a={[132, 128]} b={[134, 172]} ra={5.6} rb={3.4} swell={0.4} />
      <Limb a={[104, 120]} b={[132, 128]} ra={8.4} rb={5.8} />
      <Foot x={134} y={174} dir={1} />
      <Pintados d="M126 140 C129 142 132 142 134 140 M126 148 C129 150 132 150 134 148" />
      {/* bahag */}
      <Form d="M86 108 C96 112 108 112 116 108 L120 124 C108 128 94 128 88 124 Z" fill={t.main} />
      {/* far arm, upon the knee */}
      <Limb a={[84, 94]} b={[104, 108]} ra={4.4} rb={3.2} />
      <Limb a={[87, 66]} b={[84, 94]} ra={6} rb={4.4} fill={t.deep} hatch={false} />
      {/* torso in a dark baro, open at the chest */}
      <Form d={torsoPath([100, 58], [86, 65], [114, 65], [89, 104], [112, 104], [87, 114], [115, 114])} fill={t.deep} vol="x" />
      <Form d="M96 60 L104 60 L102 98 L98 98 Z" fill={SKIN} vol="x" w={0.8} />
      <Pintados d="M97.4 70 L100 74 L102.6 70 M97.6 78 L100 82 L102.4 78" />
      <Ln d="M90 70 C92 80 92 92 90 104 M110 70 C109 80 109 92 111 104" w={0.45} o={0.55} c="#c8b48a" />
      <Ln d="M96 60 L98 98 M104 60 L102 98" c={GOLD} w={1.1} o={0.9} />
      <Neck y={48} />
      <Kamagi x={100} y={59} w={16} n={3} />
      <Head x={100} y={44} s={0.86} hair="short" mustache age={1}>
        <Putong color={t.main} gold />
        <circle cx={-3.8} cy={2} r={1.4} fill={GOLD} stroke={INK} strokeWidth={0.4} />
      </Head>
      {/* the kampilan across the lap */}
      <Kampilan x1={86} y1={118} x2={168} y2={104} />
      {/* near arm, hand upon the hilt */}
      <Limb a={[118, 94]} b={[96, 114]} ra={4.4} rb={3.2} swell={0.1} />
      <Limb a={[114, 66]} b={[118, 94]} ra={6} rb={4.4} fill={t.deep} hatch={false} />
      <Fist x={94} y={115} a={-10} />
    </g>
  );
}

// ── Ace · Espiya, the spy beneath the salakot ───────────────────────────────
export function Espiya({ suit }: FigProps) {
  const t = th(suit);
  const cloak = "#3d3a33";
  return (
    <g>
      <Ground />
      {/* tall grass of the rice paddies */}
      <Ln d="M40 192 C42 176 40 164 36 154 M46 192 C46 174 50 164 54 156 M150 192 C152 176 156 166 160 158 M158 192 C158 178 154 168 148 160 M164 192 C166 180 170 172 174 166" c="#5d6b34" w={1} o={0.7} />
      {/* legs beneath the cloak */}
      <Limb a={[96, 140]} b={[92, 182]} ra={5.4} rb={3.2} swell={0.35} />
      <Foot x={92} y={184} dir={1} />
      <Limb a={[106, 140]} b={[110, 182]} ra={5.4} rb={3.2} swell={0.35} />
      <Foot x={110} y={184} dir={1} />
      {/* the cloak of plain cloth */}
      <Form d="M88 50 C80 70 76 110 78 150 C90 154 112 154 124 150 C126 110 122 70 112 50 C106 46 94 46 88 50 Z" fill={cloak} vol="x" />
      <path d="M100 52 C112 54 120 80 122 150 L104 152 C106 110 106 80 100 52 Z" fill="url(#engr-d)" opacity={0.45} />
      <Ln d="M90 60 C86 90 86 120 86 150 M98 56 C96 90 96 120 97 152 M106 56 C107 90 108 120 109 152 M114 60 C117 90 118 120 118 150" c="#8a8270" w={0.5} o={0.7} />
      <Ln d="M84 80 L120 80 M82 110 L122 110" c="#8a8270" w={0.4} o={0.4} />
      {/* the coin pouch at the belt */}
      <Form d="M80 118 C76 126 78 134 84 134 C90 134 92 126 88 118 Z" fill={t.main} vol="r" w={0.9} />
      <Ln d="M80 120 C83 122 86 122 88 120" c={GOLD} w={1} />
      <Neck />
      <Head x={100} y={34} s={0.86} hair="short">
        <path d="M-9 -4 C-4 -6 4 -6 9 -4 L9 3 C4 0 -4 0 -9 3 Z" fill={INK} opacity={0.35} />
        <Salakot />
      </Head>
      {/* the hand, and the blade held low */}
      <Limb a={[122, 86]} b={[126, 112]} ra={4} rb={3.2} />
      <Limb a={[112, 56]} b={[122, 86]} ra={5.6} rb={4.2} fill={cloak} hatch={false} />
      <g transform="translate(126 114) rotate(100)">
        <Form d="M-6 -1.8 L3 -1.8 L3 1.8 L-6 1.8 Z" fill="#5a3a20" vol="none" w={0.6} />
        <Form d="M3 -2.2 L24 -0.6 L28 0 L24 0.8 L3 2.2 Z" fill="#cfcbbd" vol="y" w={0.7} />
      </g>
      <Fist x={126} y={113} a={0} s={0.85} />
    </g>
  );
}

// ── Joker · Sunog, the fire that spares none ────────────────────────────────
export function Sunog(_: FigProps) {
  return (
    <g>
      {/* a column of smoke, rising into a red sky */}
      <g opacity={0.75}>
        <Form d="M70 60 C50 40 60 10 84 8 C92 -6 124 -6 132 10 C156 10 162 36 146 52 C136 40 120 44 110 50 C96 44 82 48 70 60 Z" fill="#4a3a30" vol="r" w={0.8} />
        <path d="M70 60 C50 40 60 10 84 8 C92 -6 124 -6 132 10 C156 10 162 36 146 52 C136 40 120 44 110 50 C96 44 82 48 70 60 Z" fill="url(#engr-d)" opacity={0.6} />
        <Ln d="M78 40 C84 28 96 26 104 32 M112 24 C120 16 132 18 138 28 M90 14 C98 8 110 8 116 14" c="#2a1a10" w={0.5} o={0.6} />
      </g>
      {/* palms bending in the heat */}
      {[{ x: 28, s: 1 }, { x: 176, s: -1 }].map(({ x, s }) => (
        <g key={x}>
          <path d={`M${x} 192 C${x + 4 * s} 160 ${x + 2 * s} 120 ${x + 10 * s} 86`} fill="none" stroke={INK} strokeWidth={3.2} />
          <path d={`M${x} 192 C${x + 4 * s} 160 ${x + 2 * s} 120 ${x + 10 * s} 86`} fill="none" stroke="#6b4a2a" strokeWidth={1.8} />
          {[-60, -25, 10, 40, 75].map((a, i) => (
            <path key={i} d={`M${x + 10 * s} 86 q${Math.cos((a * Math.PI) / 180) * 14 * s} ${Math.sin((a * Math.PI) / 180) * 14 - 8} ${Math.cos((a * Math.PI) / 180) * 26 * s} ${Math.sin((a * Math.PI) / 180) * 26 + 4}`} fill="none" stroke="#3e4a22" strokeWidth={1.6} />
          ))}
        </g>
      ))}
      <Ground w={86} />
      {/* the bahay kubo upon its stilts */}
      {[66, 84, 116, 134].map((x) => (
        <Form key={x} d={`M${x - 2.4} 136 L${x + 2.4} 136 L${x + 2.8} 190 L${x - 2.8} 190 Z`} fill={BAMBOO} vol="x" w={0.9} />
      ))}
      <Form d="M58 108 L142 108 L142 138 L58 138 Z" fill="#b9975a" vol="x" />
      <Ln d="M58 116 L142 116 M58 124 L142 124 M58 132 L142 132" w={0.45} o={0.7} />
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M${62 + i * 6} 108 L${62 + i * 6} 138`} stroke={INK} strokeWidth={0.35} opacity={0.5} />
      ))}
      <Form d="M88 116 L104 116 L104 138 L88 138 Z" fill="#2a1a0f" vol="none" w={0.9} />
      <Form d="M46 110 L100 66 L154 110 Z" fill="#a38a52" vol="x" />
      <path d="M46 110 L100 66 L154 110 Z" fill="url(#engr-d)" opacity={0.35} />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${54 + i * 11.4} 110 L100 66`} stroke={INK} strokeWidth={0.4} opacity={0.55} />
      ))}
      <Ln d="M58 100 L142 100 M70 90 L130 90 M82 80 L118 80" w={0.45} o={0.7} />
      {/* the flames */}
      <g>
        <Form d="M54 112 C46 94 58 82 56 64 C66 74 70 60 68 46 C80 58 86 40 84 24 C94 40 104 34 102 16 C112 30 120 38 118 54 C128 44 132 30 130 18 C142 34 150 54 140 70 C150 66 154 58 156 50 C164 74 150 96 146 112 Z" fill="url(#flame)" vol="none" w={0.9} />
        <path d="M64 110 C58 96 68 86 66 74 C74 82 80 70 78 58 C88 70 94 56 94 42 C104 56 112 52 110 38 C120 52 126 64 120 78 C130 74 134 64 136 58 C142 76 136 96 134 110 Z" fill="#f2b44a" opacity={0.55} />
        <path d="M76 110 C72 100 78 94 78 86 C84 92 88 84 88 74 C96 84 100 78 102 68 C108 80 112 86 108 96 C114 94 118 88 120 84 C124 96 120 104 118 110 Z" fill="#fbe7a8" opacity={0.7} />
        <Ln d="M60 96 C64 84 60 76 64 66 M70 100 C74 90 70 84 74 76 M84 92 C86 80 82 70 86 58 M96 96 C98 86 94 78 98 70 M112 90 C114 78 110 66 114 56 M124 100 C126 92 124 86 128 80 M138 96 C142 84 138 76 144 64" c="#7d2a10" w={0.45} o={0.6} />
      </g>
      {/* sparks */}
      {[[60, 40], [150, 30], [120, 14], [80, 20], [168, 56], [40, 70]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 1 : 1.5} fill="#f6d27a" stroke={INK} strokeWidth={0.3} />
      ))}
    </g>
  );
}

export const PH_FIGURES = { Timawa, Mamamana, Bagani, Babaylan, Dayang, Datu, Espiya, Sunog };
