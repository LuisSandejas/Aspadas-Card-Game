// Hand-inked unit illustrations, woodcut/tarot style, 200×200 art box.
// Each figure takes the suit theme so cloth, banners and shields carry the
// house colours. Shading uses the global hatch patterns from <ArtDefs/>.
import type { Suit } from "../../engine/cards";
import { EmblemPaths } from "./Emblems";
import { INK, SUIT_THEME } from "./palette";

type FigProps = { suit: Suit | "X" };

const SKIN = "#ecc9a0";
const SKIN_D = "#c99a6c";
const STEEL = "#b6bcc0";
const STEEL_D = "#6e777c";
const LEATHER = "#7b5333";
const WOOD = "#8a6238";
const HAIR = "#4a3020";

const S = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const thin = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

function Shadow({ x = 100, w = 62 }: { x?: number; w?: number }) {
  return <ellipse cx={x} cy={192} rx={w} ry={7} fill={INK} opacity={0.22} />;
}

function Emblem({ suit, x, y, s }: { suit: Suit | "X"; x: number; y: number; s: number }) {
  const t = SUIT_THEME[suit];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <EmblemPaths suit={suit} fill={t.main} light={t.light} />
    </g>
  );
}

// ── Tier I · Infantry ─────────────────────────────────────────────────────────
export function Infantry({ suit }: FigProps) {
  const t = SUIT_THEME[suit];
  return (
    <g>
      {/* rear ranks */}
      <g opacity={0.38}>
        {[30, 172].map((x, i) => (
          <g key={x}>
            <line x1={x} y1={18} x2={x - (i ? -4 : 4)} y2={150} {...thin} />
            <path d={`M${x} 6 L${x + 5} 22 L${x} 28 L${x - 5} 22 Z`} fill={STEEL} {...thin} />
            <path d={`M${x - 16} 120 C${x - 16} 98 ${x + 16} 98 ${x + 16} 120 L${x + 12} 150 L${x - 12} 150 Z`} fill={t.deep} {...thin} />
            <ellipse cx={x} cy={96} rx={15} ry={4} fill={STEEL_D} {...thin} />
            <path d={`M${x - 9} 96 C${x - 9} 84 ${x + 9} 84 ${x + 9} 96`} fill={STEEL} {...thin} />
          </g>
        ))}
      </g>
      <Shadow />
      {/* legs */}
      <path d="M86 150 L82 186 L96 188 L100 152 Z" fill={LEATHER} {...S} />
      <path d="M104 152 L110 188 L124 186 L118 150 Z" fill={LEATHER} {...S} />
      <path d="M78 186 L98 188 L98 194 L76 193 Z" fill={INK} />
      <path d="M108 188 L128 186 L130 193 L108 194 Z" fill={INK} />
      {/* spear (behind hand) */}
      <line x1={146} y1={16} x2={146} y2={190} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <line x1={146} y1={16} x2={146} y2={190} stroke={WOOD} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M146 2 L153 22 L146 32 L139 22 Z" fill={STEEL} {...S} />
      <path d="M146 6 L146 28" stroke={STEEL_D} strokeWidth={1.2} />
      {/* gambeson body */}
      <path d="M78 84 C84 76 118 76 124 84 L130 152 C116 158 88 158 74 152 Z" fill={t.main} {...S} />
      <path d="M80 100 L126 100 M78 116 L128 116 M77 132 L129 132" stroke={t.deep} strokeWidth={1.6} opacity={0.8} />
      <path d="M92 84 L90 154 M110 84 L112 154" stroke={t.deep} strokeWidth={1.3} opacity={0.6} />
      <path d="M100 150 L126 140 L130 152 C116 158 104 158 100 156 Z" fill="url(#hatch)" opacity={0.6} />
      <rect x={76} y={136} width={54} height={7} rx={2} fill={LEATHER} {...thin} />
      {/* right arm to spear */}
      <path d="M122 88 C134 92 140 104 142 112 L150 112 C150 100 142 86 126 80 Z" fill={t.main} {...S} />
      <circle cx={146} cy={113} r={6} fill={SKIN} {...S} />
      {/* head */}
      <path d="M92 76 L110 76 L108 84 L94 84 Z" fill={SKIN_D} {...thin} />
      <ellipse cx={101} cy={62} rx={13} ry={15} fill={SKIN} {...S} />
      <path d="M94 62 L98 62 M104 62 L108 62" stroke={INK} strokeWidth={2} />
      <path d="M97 70 C100 72 103 72 105 70" fill="none" stroke={INK} strokeWidth={1.4} />
      <path d="M88 66 C88 72 92 78 101 78 C110 78 114 72 114 66 L114 76 C110 82 92 82 88 76 Z" fill={HAIR} opacity={0.85} />
      {/* kettle hat */}
      <ellipse cx={101} cy={52} rx={27} ry={6} fill={STEEL_D} {...S} />
      <path d="M84 52 C84 30 118 30 118 52 Z" fill={STEEL} {...S} />
      <path d="M101 33 L101 52" stroke={STEEL_D} strokeWidth={1.6} />
      <path d="M90 46 C92 38 98 35 101 35" fill="none" stroke="#fff" strokeWidth={1.4} opacity={0.6} />
      {/* round shield */}
      <circle cx={70} cy={124} r={34} fill={t.deep} {...S} />
      <circle cx={70} cy={124} r={28} fill={t.light} stroke={INK} strokeWidth={1.4} />
      <Emblem suit={suit} x={70} y={124} s={0.42} />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return <circle key={i} cx={70 + Math.cos(a) * 31} cy={124 + Math.sin(a) * 31} r={1.6} fill={GOLDISH} stroke={INK} strokeWidth={0.6} />;
      })}
      <path d="M46 104 A34 34 0 0 1 60 92" fill="none" stroke="#fff" strokeWidth={2} opacity={0.5} />
    </g>
  );
}
const GOLDISH = "#d8b25c";

// ── Tier II · Foot Archers ────────────────────────────────────────────────────
export function Archer({ suit }: FigProps) {
  const t = SUIT_THEME[suit];
  return (
    <g>
      {/* arrows in flight */}
      <g opacity={0.45}>
        {[[18, 40], [40, 22], [8, 70]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(-28)`}>
            <line x1={0} y1={0} x2={34} y2={0} {...thin} />
            <path d="M34 0 L28 -3 L28 3 Z" fill={INK} />
            <path d="M0 0 L-5 -4 M0 0 L-5 4 M4 0 L-1 -4 M4 0 L-1 4" {...thin} />
          </g>
        ))}
      </g>
      <Shadow x={110} w={58} />
      {/* legs – striding */}
      <path d="M102 140 L84 184 L98 188 L114 146 Z" fill={LEATHER} {...S} />
      <path d="M116 142 L132 186 L146 182 L128 140 Z" fill={LEATHER} {...S} />
      <path d="M80 184 L100 189 L99 195 L77 192 Z" fill={INK} />
      <path d="M130 186 L150 181 L152 188 L132 193 Z" fill={INK} />
      {/* quiver */}
      <path d="M134 70 L156 60 L170 112 L148 120 Z" fill={LEATHER} {...S} />
      {[0, 7, 14].map((d) => (
        <g key={d}>
          <line x1={140 + d} y1={68 - d * 0.4} x2={134 + d} y2={44 - d * 0.4} {...thin} />
          <path d={`M${134 + d} ${44 - d * 0.4} l-4 -8 l6 1 z`} fill={t.main} {...thin} />
        </g>
      ))}
      {/* body: tunic */}
      <path d="M96 78 C104 70 132 72 138 82 L136 146 C122 152 104 152 94 144 Z" fill={t.main} {...S} />
      <path d="M100 118 L136 112" stroke={LEATHER} strokeWidth={6} />
      <path d="M100 118 L136 112" stroke={INK} strokeWidth={1} opacity={0.6} />
      <path d="M118 80 L114 146" stroke={t.deep} strokeWidth={1.4} opacity={0.6} />
      <path d="M116 146 L136 140 L136 146 C126 151 116 152 112 150 Z" fill="url(#hatch)" opacity={0.6} />
      {/* bow (held left) */}
      <path d="M44 24 C14 70 14 130 44 176" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <path d="M44 24 C14 70 14 130 44 176" fill="none" stroke={WOOD} strokeWidth={3} strokeLinecap="round" />
      {/* string drawn to cheek */}
      <path d="M44 24 L112 70 L44 176" fill="none" stroke={INK} strokeWidth={1.2} />
      {/* arrow nocked */}
      <line x1={112} y1={70} x2={26} y2={88} stroke={INK} strokeWidth={2.4} />
      <path d="M26 88 L36 82 L36 92 Z" fill={STEEL} {...thin} />
      <path d="M112 70 l6 -6 m-6 6 l7 3" stroke={t.main} strokeWidth={3} />
      {/* bow arm */}
      <path d="M100 82 C80 84 56 88 30 92 L30 100 C58 98 82 96 104 94 Z" fill={t.deep} {...S} />
      <circle cx={30} cy={96} r={6.5} fill={SKIN} {...S} />
      {/* draw arm */}
      <path d="M130 84 C126 74 118 70 112 70 L110 78 C118 80 122 84 124 92 Z" fill={t.deep} {...S} />
      <circle cx={112} cy={72} r={5.5} fill={SKIN} {...S} />
      {/* head in hood, profile left */}
      <path d="M108 30 C126 26 136 40 134 58 C132 70 126 78 118 80 L104 80 C96 70 92 50 108 30 Z" fill={t.deep} {...S} />
      <path d="M104 46 C98 50 96 58 98 64 C100 70 106 72 112 72 C118 70 120 60 118 52 C116 46 110 44 104 46 Z" fill={SKIN} {...S} />
      <path d="M100 56 L96 60 L100 61" fill={SKIN} {...thin} />
      <path d="M104 54 L109 54" stroke={INK} strokeWidth={2} />
      <path d="M104 66 C106 67 108 67 110 66" fill="none" {...thin} />
      <path d="M108 30 C120 36 124 48 120 56" fill="none" stroke={t.main} strokeWidth={2} opacity={0.8} />
    </g>
  );
}

// ── Tier III · Knights ────────────────────────────────────────────────────────
export function Knight({ suit }: FigProps) {
  const t = SUIT_THEME[suit];
  return (
    <g>
      {/* banner */}
      <line x1={164} y1={10} x2={164} y2={186} stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <line x1={164} y1={10} x2={164} y2={186} stroke={WOOD} strokeWidth={2} />
      <path d="M166 16 C176 14 190 20 196 16 L196 64 L186 56 L178 68 C174 62 170 62 166 64 Z" fill={t.main} {...S} />
      <Emblem suit={suit} x={181} y={36} s={0.2} />
      <circle cx={164} cy={8} r={3.6} fill={GOLDISH} {...thin} />
      <Shadow />
      {/* legs in plate */}
      <path d="M80 150 L78 186 L96 188 L98 152 Z" fill={STEEL} {...S} />
      <path d="M104 152 L106 188 L124 186 L122 150 Z" fill={STEEL} {...S} />
      <path d="M80 166 L97 168 M105 168 L122 166" {...thin} />
      <path d="M74 186 L98 188 L98 194 L72 193 Z" fill={INK} />
      <path d="M104 188 L128 186 L130 193 L104 194 Z" fill={INK} />
      {/* mail skirt */}
      <path d="M70 128 L132 128 L136 160 C116 166 86 166 66 160 Z" fill={STEEL_D} {...S} />
      <rect x={66} y={128} width={70} height={36} fill="url(#mail)" opacity={0.7} />
      {/* surcoat */}
      <path d="M72 74 C84 66 118 66 130 74 L136 158 C122 164 82 164 66 158 Z" fill={t.main} {...S} />
      <path d="M101 76 L101 160" stroke={t.deep} strokeWidth={1.4} opacity={0.5} />
      <Emblem suit={suit} x={101} y={110} s={0.36} />
      <rect x={68} y={128} width={66} height={7} rx={2} fill={LEATHER} {...thin} />
      <circle cx={101} cy={131} r={4} fill={GOLDISH} {...thin} />
      <path d="M110 158 L134 150 L136 158 C126 162 114 163 108 162 Z" fill="url(#hatch)" opacity={0.6} />
      {/* pauldrons */}
      <path d="M60 86 C60 70 76 64 86 70 L84 92 C74 96 64 96 60 86 Z" fill={STEEL} {...S} />
      <path d="M142 86 C142 70 126 64 116 70 L118 92 C128 96 138 96 142 86 Z" fill={STEEL} {...S} />
      <path d="M64 80 C70 74 78 72 84 74" fill="none" stroke="#fff" strokeWidth={1.6} opacity={0.6} />
      {/* arms to sword hilt */}
      <path d="M66 92 C66 112 78 126 94 128 L96 118 C84 116 78 106 80 92 Z" fill={STEEL} {...S} />
      <path d="M136 92 C136 112 124 126 108 128 L106 118 C118 116 124 106 122 92 Z" fill={STEEL} {...S} />
      {/* greatsword, point down */}
      <path d="M97 132 L105 132 L104 186 L101 194 L98 186 Z" fill={STEEL} {...S} />
      <path d="M101 134 L101 186" stroke={STEEL_D} strokeWidth={1.2} />
      <rect x={82} y={122} width={38} height={7} rx={3} fill={GOLDISH} {...S} />
      <rect x={97} y={104} width={8} height={20} fill={LEATHER} {...S} />
      <circle cx={101} cy={101} r={6} fill={GOLDISH} {...S} />
      {/* gauntlets on the cross */}
      <ellipse cx={92} cy={118} rx={8} ry={7} fill={STEEL_D} {...S} />
      <ellipse cx={110} cy={118} rx={8} ry={7} fill={STEEL_D} {...S} />
      {/* great helm */}
      <path d="M82 30 C82 14 120 14 120 30 L122 66 C110 72 92 72 80 66 Z" fill={STEEL} {...S} />
      <path d="M82 44 L120 44" stroke={INK} strokeWidth={4} />
      <path d="M86 44 L116 44" stroke="#111" strokeWidth={2.2} />
      <path d="M101 44 L101 68" {...thin} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle cx={92} cy={54 + i * 5} r={1.1} fill={INK} />
          <circle cx={110} cy={54 + i * 5} r={1.1} fill={INK} />
        </g>
      ))}
      <path d="M86 24 C90 18 96 17 100 17" fill="none" stroke="#fff" strokeWidth={1.8} opacity={0.7} />
      {/* plume */}
      <path d="M101 16 C96 2 108 -4 122 2 C114 4 110 8 112 14 C120 8 132 10 138 18 C126 16 116 18 108 22 Z" fill={t.main} {...S} />
    </g>
  );
}

// ── Jack · Medic ──────────────────────────────────────────────────────────────
export function Medic({ suit }: FigProps) {
  const t = SUIT_THEME[suit];
  return (
    <g>
      <radialGradient id={`lantern-${suit}`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#fff2b0" stopOpacity={0.95} />
        <stop offset="1" stopColor="#ffcf5a" stopOpacity={0} />
      </radialGradient>
      <circle cx={52} cy={118} r={46} fill={`url(#lantern-${suit})`} />
      <Shadow />
      {/* staff */}
      <line x1={150} y1={20} x2={140} y2={192} stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <line x1={150} y1={20} x2={140} y2={192} stroke={WOOD} strokeWidth={3} strokeLinecap="round" />
      <path d="M150 20 C160 12 166 22 158 28" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      {/* robe */}
      <path d="M74 70 C86 58 120 58 132 70 L148 188 C120 196 82 196 56 188 Z" fill={t.deep} {...S} />
      <path d="M100 74 L96 190" stroke={INK} strokeWidth={1.4} opacity={0.5} />
      <path d="M58 186 L74 110 L86 192 Z" fill="url(#hatch)" opacity={0.5} />
      <path d="M120 120 L146 186 L126 190 Z" fill="url(#hatch)" opacity={0.5} />
      {/* rope belt + satchel */}
      <path d="M74 116 C90 122 112 122 130 116" fill="none" stroke={LEATHER} strokeWidth={5} />
      <path d="M114 120 L112 150" stroke={LEATHER} strokeWidth={3} />
      <path d="M110 96 C122 112 130 120 130 120 L130 154 L104 156 Z" fill="none" />
      <rect x={112} y={130} width={30} height={26} rx={5} fill={LEATHER} {...S} />
      <path d="M112 136 L142 136" {...thin} />
      <path d="M124 142 C122 146 126 150 128 146 C130 150 134 146 132 142" fill="none" stroke="#7bb069" strokeWidth={2} />
      {/* sprig of herbs */}
      <path d="M78 116 C76 104 82 96 86 92" fill="none" stroke="#5c8a4c" strokeWidth={2} />
      <ellipse cx={84} cy={98} rx={4} ry={2} fill="#7bb069" transform="rotate(-40 84 98)" {...thin} />
      <ellipse cx={80} cy={106} rx={4} ry={2} fill="#7bb069" transform="rotate(30 80 106)" {...thin} />
      {/* arm with lantern */}
      <path d="M78 76 C66 86 60 100 58 110 L68 112 C70 102 76 94 84 88 Z" fill={t.deep} {...S} />
      <circle cx={62} cy={112} r={5.5} fill={SKIN} {...S} />
      <path d="M62 112 L56 118 M62 112 L52 112" stroke={INK} strokeWidth={1.4} />
      <path d="M44 116 L60 116 L62 140 L42 140 Z" fill="#ffe38a" {...S} />
      <path d="M46 116 L52 108 L58 116" fill="none" stroke={INK} strokeWidth={2} />
      <path d="M44 128 L62 128 M52 116 L52 140" {...thin} />
      <rect x={40} y={140} width={24} height={5} fill={INK} />
      {/* staff arm */}
      <path d="M128 76 C140 84 146 92 146 100 L138 104 C136 96 130 90 122 86 Z" fill={t.deep} {...S} />
      <circle cx={143} cy={102} r={5.5} fill={SKIN} {...S} />
      {/* hood + face */}
      <path d="M74 54 C74 22 128 22 128 54 C128 70 122 80 112 84 L90 84 C80 80 74 70 74 54 Z" fill={t.main} {...S} />
      <path d="M86 52 C86 40 116 40 116 52 C116 66 110 76 101 76 C92 76 86 66 86 52 Z" fill="#3a2a1d" />
      <path d="M89 56 C89 48 113 48 113 56 C113 68 108 74 101 74 C94 74 89 68 89 56 Z" fill={SKIN} {...thin} />
      <path d="M94 58 L98 58 M104 58 L108 58" stroke={INK} strokeWidth={1.8} />
      <path d="M97 67 C100 69 103 69 105 67" fill="none" {...thin} />
      <path d="M89 50 C94 44 108 44 113 50 L113 56 C106 52 96 52 89 56 Z" fill="url(#hatch)" opacity={0.8} />
      <path d="M80 34 C86 26 96 24 104 24" fill="none" stroke={t.light} strokeWidth={2} opacity={0.6} />
    </g>
  );
}

// ── Queen · Officer ───────────────────────────────────────────────────────────
export function Queen({ suit }: FigProps) {
  const t = SUIT_THEME[suit];
  return (
    <g>
      <Shadow w={70} />
      {/* cape */}
      <path d="M70 68 C40 100 34 160 30 192 L172 192 C166 160 160 100 132 68 Z" fill={t.deep} {...S} />
      <path d="M36 190 L54 120 L62 192 Z M146 192 L150 120 L168 190 Z" fill="url(#hatch)" opacity={0.55} />
      {/* gown */}
      <path d="M82 104 L120 104 L150 192 L52 192 Z" fill={t.main} {...S} />
      <path d="M101 106 L100 192 M90 108 L74 192 M112 108 L128 192" stroke={t.deep} strokeWidth={1.4} opacity={0.6} />
      <path d="M56 186 C80 180 122 180 148 186" fill="none" stroke={GOLDISH} strokeWidth={3} />
      {/* armoured bodice */}
      <path d="M80 70 C88 64 114 64 122 70 L120 106 C110 112 92 112 82 106 Z" fill={STEEL} {...S} />
      <path d="M101 70 L101 108" {...thin} />
      <path d="M84 86 C94 90 108 90 118 86" fill="none" {...thin} />
      <Emblem suit={suit} x={101} y={80} s={0.13} />
      <path d="M82 104 L120 104" stroke={GOLDISH} strokeWidth={3} />
      {/* sword held upright before her */}
      <path d="M98 4 L104 4 L104 92 L98 92 Z" fill={STEEL} {...S} />
      <path d="M98 4 L101 -6 L104 4" fill={STEEL} {...S} />
      <path d="M101 2 L101 90" stroke={STEEL_D} strokeWidth={1} />
      <rect x={84} y={90} width={34} height={6} rx={3} fill={GOLDISH} {...S} />
      <rect x={98} y={96} width={6} height={16} fill={LEATHER} {...S} />
      <circle cx={101} cy={115} r={5} fill={GOLDISH} {...S} />
      {/* arms */}
      <path d="M80 74 C70 84 74 100 92 104 L94 96 C84 94 82 86 86 78 Z" fill={t.main} {...S} />
      <path d="M122 74 C132 84 128 100 110 104 L108 96 C118 94 120 86 116 78 Z" fill={t.main} {...S} />
      <ellipse cx={95} cy={102} rx={6} ry={5} fill={SKIN} {...S} />
      <ellipse cx={107} cy={102} rx={6} ry={5} fill={SKIN} {...S} />
      {/* hair */}
      <path d="M78 40 C76 22 126 22 124 40 C128 60 132 74 128 86 L118 80 C116 70 116 64 114 60 L88 60 C86 66 86 72 84 80 L74 86 C70 74 74 58 78 40 Z" fill={HAIR} {...S} />
      {/* face */}
      <path d="M86 42 C86 30 116 30 116 42 C116 56 110 66 101 66 C92 66 86 56 86 42 Z" fill={SKIN} {...S} />
      <path d="M91 45 C93 43 96 43 98 45 M104 45 C106 43 109 43 111 45" fill="none" stroke={INK} strokeWidth={1.8} />
      <path d="M101 46 L99 53 L102 54" fill="none" {...thin} />
      <path d="M96 58 C99 60 103 60 106 58" fill="none" stroke="#9c3b32" strokeWidth={2} />
      {/* crown */}
      <path d="M84 34 L84 18 L92 26 L101 12 L110 26 L118 18 L118 34 Z" fill={GOLDISH} {...S} />
      <circle cx={101} cy={26} r={3} fill={t.main} {...thin} />
      <circle cx={90} cy={30} r={2} fill={t.light} {...thin} />
      <circle cx={112} cy={30} r={2} fill={t.light} {...thin} />
    </g>
  );
}

// ── King · Commander ──────────────────────────────────────────────────────────
export function King({ suit }: FigProps) {
  const t = SUIT_THEME[suit];
  return (
    <g>
      {/* throne */}
      <path d="M44 192 L44 70 C44 30 158 30 158 70 L158 192 Z" fill={WOOD} {...S} />
      <path d="M54 192 L54 76 C54 44 148 44 148 76 L148 192 Z" fill={t.deep} {...S} />
      <path d="M58 80 C70 60 132 60 144 80" fill="none" stroke={GOLDISH} strokeWidth={2} />
      <circle cx={44} cy={66} r={7} fill={GOLDISH} {...S} />
      <circle cx={158} cy={66} r={7} fill={GOLDISH} {...S} />
      <path d="M101 30 L106 42 L101 48 L96 42 Z" fill={GOLDISH} {...S} />
      <Shadow w={76} />
      {/* robe */}
      <path d="M66 96 C74 82 128 82 136 96 L150 190 L52 190 Z" fill={t.main} {...S} />
      <path d="M101 90 L101 190" stroke={t.deep} strokeWidth={1.6} />
      <path d="M58 182 L146 182 L150 192 L52 192 Z" fill="#f7f3ea" {...S} />
      {[62, 78, 94, 110, 126, 142].map((x) => <path key={x} d={`M${x} 185 l2 4 l2 -4 z`} fill={INK} />)}
      <path d="M108 120 L140 112 L148 182 L112 184 Z" fill="url(#hatch)" opacity={0.55} />
      {/* ermine collar */}
      <path d="M66 96 C80 106 122 106 136 96 C134 88 124 82 101 82 C78 82 68 88 66 96 Z" fill="#f7f3ea" {...S} />
      {[76, 88, 100, 112, 124].map((x, i) => <path key={x} d={`M${x} ${92 + (i % 2) * 4} l2 4 l2 -4 z`} fill={INK} />)}
      {/* left arm resting, right holds sceptre */}
      <path d="M68 100 C58 120 58 140 64 150 L76 148 C74 136 76 122 82 110 Z" fill={t.main} {...S} />
      <ellipse cx={70} cy={152} rx={7} ry={6} fill={SKIN} {...S} />
      <path d="M134 100 C146 112 148 124 142 134 L130 128 C132 122 130 114 124 108 Z" fill={t.main} {...S} />
      <line x1={136} y1={60} x2={134} y2={176} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <line x1={136} y1={60} x2={134} y2={176} stroke={GOLDISH} strokeWidth={2.6} strokeLinecap="round" />
      <g transform="translate(136 52) scale(0.17)">
        <EmblemPaths suit={suit} fill={t.main} light={t.light} />
      </g>
      <ellipse cx={136} cy={130} rx={7} ry={6} fill={SKIN} {...S} />
      {/* head */}
      <path d="M84 52 C84 36 118 36 118 52 C118 66 112 76 101 76 C90 76 84 66 84 52 Z" fill={SKIN} {...S} />
      <path d="M90 54 C92 52 95 52 97 54 M105 54 C107 52 110 52 112 54" fill="none" stroke={INK} strokeWidth={1.8} />
      <path d="M101 56 L99 63 L102 64" fill="none" {...thin} />
      {/* beard */}
      <path d="M84 58 C84 76 90 92 101 98 C112 92 118 76 118 58 C114 66 108 68 101 68 C94 68 88 66 84 58 Z" fill="#8a8580" {...S} />
      <path d="M94 74 C96 82 98 88 101 92 M108 74 C106 82 104 88 101 92" fill="none" stroke={INK} strokeWidth={1} opacity={0.6} />
      <path d="M94 66 C98 64 104 64 108 66" fill="none" stroke={INK} strokeWidth={1.8} />
      {/* crown */}
      <path d="M82 46 L80 22 L90 32 L96 14 L101 28 L106 14 L112 32 L122 22 L120 46 Z" fill={GOLDISH} {...S} />
      <rect x={81} y={40} width={40} height={7} fill={GOLDISH} {...S} />
      <circle cx={101} cy={43.5} r={2.6} fill={t.main} {...thin} />
      <circle cx={90} cy={43.5} r={2} fill={t.light} {...thin} />
      <circle cx={112} cy={43.5} r={2} fill={t.light} {...thin} />
      {[[80, 22], [96, 14], [106, 14], [122, 22]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.4} fill={GOLDISH} {...thin} />)}
    </g>
  );
}

// ── Ace · Spy ─────────────────────────────────────────────────────────────────
export function Spy({ suit }: FigProps) {
  const t = SUIT_THEME[suit];
  return (
    <g>
      {/* crescent moon */}
      <path d="M160 18 C140 22 134 48 150 62 C130 58 124 30 142 18 C148 14 156 14 160 18 Z" fill="#f6eecb" {...thin} />
      <Shadow />
      {/* cloak */}
      <path d="M100 26 C66 30 56 62 58 92 C54 130 40 170 36 192 L166 192 C160 166 148 130 144 92 C146 60 134 30 100 26 Z" fill="#2b2a33" {...S} />
      <path d="M58 92 C54 130 40 170 36 192 L70 192 C70 150 74 120 76 96 Z" fill="url(#hatch)" opacity={0.7} />
      <path d="M140 100 C146 140 156 170 166 192 L136 192 C134 160 132 130 128 104 Z" fill={t.deep} opacity={0.8} />
      {/* cloak lining glimpse */}
      <path d="M86 100 C80 140 82 170 86 192 L116 192 C120 160 120 130 114 100 Z" fill={t.main} {...S} />
      <path d="M100 100 L100 192" stroke={t.deep} strokeWidth={1.4} />
      {/* hand with dagger */}
      <path d="M118 110 C130 112 138 120 140 128 L132 134 C128 126 122 122 114 120 Z" fill="#2b2a33" {...S} />
      <ellipse cx={137} cy={132} rx={6} ry={5} fill={SKIN} {...S} />
      <path d="M137 128 L160 96 L164 100 L141 133 Z" fill={STEEL} {...S} />
      <path d="M131 126 L143 138" stroke={GOLDISH} strokeWidth={4} strokeLinecap="round" />
      <path d="M152 106 L158 98" stroke="#fff" strokeWidth={1.2} opacity={0.8} />
      {/* other hand, finger to lips */}
      <path d="M80 104 C76 92 82 80 92 74 L98 80 C92 86 90 94 90 102 Z" fill="#2b2a33" {...S} />
      {/* hood & masked face */}
      <path d="M68 66 C66 30 134 30 132 66 C130 84 120 92 100 94 C80 92 70 84 68 66 Z" fill="#34333d" {...S} />
      <path d="M80 62 C80 46 120 46 120 62 C120 78 112 88 100 88 C88 88 80 78 80 62 Z" fill="#141318" />
      <path d="M84 66 C84 56 116 56 116 66 C116 78 110 86 100 86 C90 86 84 78 84 66 Z" fill={SKIN} opacity={0.75} {...thin} />
      <path d="M82 60 C90 56 110 56 118 60 L118 70 C110 66 90 66 82 70 Z" fill={t.deep} {...S} />
      <path d="M88 64 L96 64 M104 64 L112 64" stroke="#ffe9a8" strokeWidth={2.4} strokeLinecap="round" />
      <ellipse cx={92} cy={80} rx={4.5} ry={3.5} fill={SKIN} {...thin} />
      <line x1={92} y1={76} x2={94} y2={86} stroke={INK} strokeWidth={1.4} />
    </g>
  );
}

// ── Joker · Scorched Earth ────────────────────────────────────────────────────
export function Scorched(_: FigProps) {
  return (
    <g>
      {/* ruined tower */}
      <path d="M22 192 L26 70 L36 62 L40 74 L50 58 L56 72 L64 64 L66 192 Z" fill="#2d1c14" {...S} />
      <path d="M34 96 L44 96 L44 112 L34 112 Z M46 130 L56 130 L56 146 L46 146 Z" fill="#ff9a3c" {...thin} />
      <path d="M150 192 L152 98 L160 90 L166 100 L176 88 L180 102 L184 192 Z" fill="#2d1c14" {...S} />
      <path d="M160 122 L170 122 L170 138 L160 138 Z" fill="#ff9a3c" {...thin} />
      {/* smoke */}
      <g opacity={0.5}>
        <path d="M60 60 C50 40 70 24 86 30 C90 14 116 12 122 28 C138 20 156 32 150 50" fill="#4a3a35" stroke={INK} strokeWidth={1.2} />
      </g>
      {/* flames */}
      <path d="M30 192 C24 160 46 150 44 122 C60 138 62 150 66 160 C70 130 82 110 80 84 C98 104 104 126 102 146 C112 128 118 110 116 90 C136 112 144 140 136 160 C146 150 152 140 152 128 C170 148 176 172 168 192 Z" fill="#c2501c" {...S} />
      <path d="M54 192 C50 172 64 164 66 150 C76 164 78 172 80 178 C84 160 92 148 92 130 C106 146 110 164 106 182 C114 172 120 160 120 148 C132 164 134 180 128 192 Z" fill="#f0a03a" {...thin} />
      <path d="M80 192 C78 180 88 174 90 166 C96 176 100 182 100 192 Z M106 192 C106 184 112 178 114 172 C120 180 120 188 118 192 Z" fill="#ffe7a0" />
      {/* jester mask floating above */}
      <path d="M70 52 C66 30 78 14 88 8 C86 22 92 30 100 34 C108 30 114 22 112 8 C122 14 134 30 130 52 Z" fill="#7a1d1a" {...S} />
      <path d="M100 34 C100 20 96 8 100 0 C104 8 100 20 100 34" fill="#d1a136" {...thin} />
      <circle cx={88} cy={8} r={4} fill={GOLDISH} {...thin} />
      <circle cx={112} cy={8} r={4} fill={GOLDISH} {...thin} />
      <circle cx={100} cy={0} r={3.5} fill={GOLDISH} {...thin} />
      <path d="M72 50 C72 82 86 96 100 96 C114 96 128 82 128 50 C120 56 110 58 100 58 C90 58 80 56 72 50 Z" fill="#f4ead6" {...S} />
      <path d="M80 64 C84 58 92 58 96 64 C92 68 84 68 80 64 Z M104 64 C108 58 116 58 120 64 C116 68 108 68 104 64 Z" fill={INK} />
      <path d="M84 78 C92 88 108 88 116 78 C110 82 90 82 84 78 Z" fill={INK} />
      <path d="M88 79 L90 83 M96 81 L97 85 M104 81 L103 85 M112 79 L110 83" stroke="#f4ead6" strokeWidth={1.4} />
      <path d="M100 66 L98 74 L102 74 Z" fill={INK} opacity={0.6} />
    </g>
  );
}
