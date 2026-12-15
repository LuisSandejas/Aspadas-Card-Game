// Bust portraits of generals and players, engraved and washed with colour in
// the manner of the card plates.
import { memo, useId } from "react";
import type { PortraitSpec } from "../../data/story";
import { Form, Head, INK_PH as INK, Kamagi, Ln, Pintados, Putong, Salakot, Sampaguita } from "./FiguresPH";

/** A crown of the mainland, in the head's own units. */
function Crown() {
  return (
    <g>
      <Form d="M-9 -9 L-9.6 -18 L-5.4 -13.2 L-1.6 -20 L2 -13.4 L5.8 -19 L8 -9 C3 -10.8 -4 -10.8 -9 -9 Z" fill="#caa04a" vol="x" w={0.7} />
      <circle cx={-1.6} cy={-20} r={1} fill="#8e2a1e" stroke={INK} strokeWidth={0.3} />
      <circle cx={5.8} cy={-19} r={0.9} fill="#3c4f7c" stroke={INK} strokeWidth={0.3} />
      <Ln d="M-9 -11.6 C-4 -13 3 -13 8.2 -11.4" w={0.4} />
    </g>
  );
}

/** A plain hood of cloth, in the head's own units. */
function Hood({ color }: { color: string }) {
  return <Form d="M-11 14 C-14 0 -12 -16 0 -18.6 C8 -19.6 11 -12 9 -6 C6 -10 0 -11.6 -4 -9 C-7 -6 -7 2 -6 8 C-6.6 11 -8.6 13 -11 14 Z" fill={color} vol="x" w={0.8} />;
}

export const Portrait = memo(function Portrait({ p, frame = true, bg = "#e6d3a8" }: { p: PortraitSpec; frame?: boolean; bg?: string }) {
  const uid = useId().replace(/:/g, "");
  const fem = !!p.longHair && !p.beard;
  const hair = p.headwear === "knot" ? "knot" : p.longHair ? "long" : "short";
  return (
    <svg viewBox="0 0 120 140" className="portrait-svg" aria-hidden>
      <defs>
        <clipPath id={`oval-${uid}`}>
          <ellipse cx="60" cy="70" rx="56" ry="66" />
        </clipPath>
        <radialGradient id={`bg-${uid}`} cx="0.42" cy="0.38" r="0.8">
          <stop offset="0" stopColor="#f6ebd0" />
          <stop offset="1" stopColor={bg} />
        </radialGradient>
      </defs>
      <g clipPath={`url(#oval-${uid})`}>
        <rect width="120" height="140" fill={`url(#bg-${uid})`} />
        <rect width="120" height="140" fill="url(#engr-h)" opacity="0.35" />
        {/* shoulders */}
        <Form d="M4 140 C6 114 26 102 54 100 C84 100 108 112 116 140 Z" fill={p.robe} vol="x" />
        <path d="M4 140 C6 114 26 102 54 100 L40 140 Z" fill="url(#engr-d)" opacity="0.18" />
        <Ln d="M38 104 C46 112 66 114 78 104" c={p.trim} w={3} o={0.9} />
        <Ln d="M38 104 C46 112 66 114 78 104" w={0.5} />
        <Ln d="M30 116 C34 124 36 132 36 140 M88 114 C86 122 86 132 88 140" w={0.5} o={0.5} />
        {p.tattoo && <Pintados d="M16 126 C26 116 36 114 42 116 M20 132 C30 122 38 120 44 122 M98 124 C90 116 82 114 76 116 M96 132 C88 122 80 120 74 122" />}
        {/* neck */}
        <Form d="M49 80 L49 102 C54 106 62 106 67 102 L67 80 Z" fill={p.skin} vol="x" />
        <Ln d="M50 96 C56 99 62 99 66 96" w={0.5} o={0.5} />
        {p.gold && <Kamagi x={58} y={100} w={22} n={3} />}
        <Head x={58} y={62} s={2.25} fem={fem} hair={hair} beard={!!p.beard} skin={p.skin} hairCol={p.hair} eye={p.eyes ?? INK} age={p.scar ? 1 : 0}>
          {p.headwear === "putong" && <Putong color={p.robe} gold={!!p.gold} />}
          {p.headwear === "salakot" && <Salakot />}
          {p.headwear === "sampaguita" && <Sampaguita />}
          {p.headwear === "crown" && <Crown />}
          {(p.headwear === "hood" || p.headwear === "veil") && <Hood color={p.robe} />}
          {p.earrings && (
            <g>
              <circle cx={-4.2} cy={3.6} r={1.5} fill="#caa04a" stroke={INK} strokeWidth={0.35} />
              <path d="M-4.2 5 L-4.2 7.4" stroke="#caa04a" strokeWidth={0.8} />
            </g>
          )}
          {p.scar && <Ln d="M3.4 -6.2 L6 -1.2" c="#7a3a2a" w={0.5} o={0.9} />}
        </Head>
      </g>
      {frame && (
        <g>
          <ellipse cx="60" cy="70" rx="56" ry="66" fill="none" stroke={INK} strokeWidth="2.4" />
          <ellipse cx="60" cy="70" rx="52.6" ry="62.6" fill="none" stroke={p.trim} strokeWidth="1.2" opacity="0.8" />
        </g>
      )}
    </svg>
  );
});
