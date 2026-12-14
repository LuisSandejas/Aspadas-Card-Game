// Parametric inked bust portraits for generals and players.
import { memo, useId } from "react";
import type { PortraitSpec } from "../../data/story";
import { INK } from "./palette";

const S = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

export const Portrait = memo(function Portrait({ p, frame = true, bg = "#e9d7ae" }: { p: PortraitSpec; frame?: boolean; bg?: string }) {
  const uid = useId().replace(/:/g, "");
  const eye = p.eyes ?? INK;
  return (
    <svg viewBox="0 0 120 140" className="portrait-svg" aria-hidden>
      <defs>
        <clipPath id={`oval-${uid}`}>
          <ellipse cx="60" cy="70" rx="56" ry="66" />
        </clipPath>
        <radialGradient id={`bg-${uid}`} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="1" stopColor={bg} />
        </radialGradient>
      </defs>
      <g clipPath={`url(#oval-${uid})`}>
        <rect width="120" height="140" fill={`url(#bg-${uid})`} />
        <rect width="120" height="140" fill="url(#hatch-light)" opacity="0.25" />
        {/* long hair behind */}
        {p.longHair && <path d="M30 60 C26 30 94 30 90 60 C94 90 96 110 92 124 L28 124 C24 110 26 90 30 60 Z" fill={p.hair} {...S} />}
        {/* shoulders */}
        <path d="M8 140 C10 112 30 100 60 100 C90 100 110 112 112 140 Z" fill={p.robe} {...S} />
        <path d="M40 102 C46 112 74 112 80 102" fill="none" stroke={p.trim} strokeWidth="4" />
        <path d="M60 104 L60 140" stroke={INK} strokeWidth="1.2" opacity="0.5" />
        <path d="M12 140 C16 120 26 110 40 104 L44 140 Z" fill="url(#hatch)" opacity="0.4" />
        {/* neck */}
        <path d="M50 86 L70 86 L72 104 C66 108 54 108 48 104 Z" fill={p.skin} {...S} />
        <path d="M50 96 C56 100 64 100 70 96" fill="none" stroke={INK} strokeWidth="1" opacity="0.4" />
        {/* head */}
        <path d="M38 56 C38 34 82 34 82 56 C82 78 72 94 60 94 C48 94 38 78 38 56 Z" fill={p.skin} {...S} />
        <path d="M38 62 C40 80 48 92 60 94 C52 88 44 78 42 62 Z" fill={INK} opacity="0.12" />
        {/* ears */}
        <path d="M38 58 C33 56 32 66 38 68" fill={p.skin} {...S} />
        <path d="M82 58 C87 56 88 66 82 68" fill={p.skin} {...S} />
        {/* brows & eyes */}
        <path d="M45 56 C49 53 53 53 56 55 M64 55 C67 53 71 53 75 56" fill="none" stroke={p.hair === "#ece8df" ? "#9a958d" : INK} strokeWidth="2" />
        <ellipse cx="51" cy="61" rx="3.4" ry="2.2" fill="#fff" stroke={INK} strokeWidth="1" />
        <ellipse cx="69" cy="61" rx="3.4" ry="2.2" fill="#fff" stroke={INK} strokeWidth="1" />
        <circle cx="51.5" cy="61.2" r="1.6" fill={eye} />
        <circle cx="69.5" cy="61.2" r="1.6" fill={eye} />
        {/* nose & mouth */}
        <path d="M60 62 L57 74 L61 75" fill="none" stroke={INK} strokeWidth="1.4" />
        <path d="M53 82 C57 84 63 84 67 82" fill="none" stroke="#7d3329" strokeWidth="1.8" />
        {p.scar && <path d="M70 52 L76 70" stroke="#8a3b2e" strokeWidth="1.8" />}
        {/* beard */}
        {p.beard && (
          <path d="M40 66 C40 88 50 100 60 102 C70 100 80 88 80 66 C76 76 70 78 60 78 C50 78 44 76 40 66 Z M54 82 C58 80 62 80 66 82 C62 86 58 86 54 82 Z" fill={p.hair} fillRule="evenodd" {...S} />
        )}
        {/* hair / headwear */}
        {p.headwear === "none" || p.headwear === "circlet" ? (
          <path d="M37 56 C34 32 52 24 62 26 C76 26 88 36 83 58 C80 46 74 40 66 40 C58 46 46 46 40 44 C38 48 37 52 37 56 Z" fill={p.hair} {...S} />
        ) : null}
        {p.headwear === "circlet" && (
          <g>
            <path d="M38 46 C48 40 72 40 82 46" fill="none" stroke="#d4a948" strokeWidth="3.5" />
            <circle cx="60" cy="41.5" r="3" fill="#7aa2e0" stroke={INK} strokeWidth="1" />
          </g>
        )}
        {p.headwear === "crown" && (
          <g>
            <path d="M37 56 C34 34 86 34 83 56 C80 46 74 42 60 42 C46 42 40 46 37 56 Z" fill={p.hair} {...S} />
            <path d="M38 42 L36 18 L46 28 L52 12 L60 26 L68 12 L74 28 L84 18 L82 42 Z" fill="url(#gold-foil)" {...S} />
            <circle cx="60" cy="36" r="3" fill="#b31d1d" stroke={INK} strokeWidth="1" />
          </g>
        )}
        {p.headwear === "hood" && (
          <path d="M28 80 C22 40 40 18 60 18 C80 18 98 40 92 80 C88 64 84 52 80 46 C72 40 48 40 40 46 C36 52 32 64 28 80 Z" fill={p.robe} {...S} />
        )}
        {p.headwear === "helm" && (
          <g>
            <path d="M34 58 C30 26 90 26 86 58 L80 58 C78 46 70 40 60 40 C50 40 42 46 40 58 Z" fill="url(#steel-foil)" {...S} />
            <path d="M60 22 L60 58" stroke={INK} strokeWidth="1.4" />
            <path d="M56 40 L64 40 L62 70 L58 70 Z" fill="url(#steel-foil)" {...S} />
          </g>
        )}
        {p.headwear === "cap" && (
          <g>
            <path d="M36 54 C34 30 86 30 84 54 C76 46 44 46 36 54 Z" fill="#4a3a2a" {...S} />
            <path d="M34 54 C46 48 74 48 86 54 L86 58 C74 52 46 52 34 58 Z" fill="#6b5338" {...S} />
          </g>
        )}
        {p.headwear === "tricorn" && (
          <g>
            <path d="M37 56 C34 40 86 40 83 56 C80 48 74 46 60 46 C46 46 40 48 37 56 Z" fill={p.hair} {...S} />
            <path d="M20 46 C40 30 80 30 100 46 C84 40 76 42 60 44 C44 42 36 40 20 46 Z" fill="#2a1d13" {...S} />
            <path d="M40 38 C44 20 76 20 80 38 Z" fill="#2a1d13" {...S} />
            <path d="M74 26 C84 14 96 18 92 30" fill="none" stroke={p.trim} strokeWidth="3" />
          </g>
        )}
        {p.headwear === "veil" && <path d="M30 90 C24 40 40 22 60 22 C80 22 96 40 90 90 C86 70 82 54 78 48 C70 40 50 40 42 48 C38 54 34 70 30 90 Z" fill="#efe6d4" {...S} />}
      </g>
      {frame && (
        <g fill="none">
          <ellipse cx="60" cy="70" rx="56" ry="66" stroke={INK} strokeWidth="5" />
          <ellipse cx="60" cy="70" rx="56" ry="66" stroke="url(#gold-foil)" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
});
