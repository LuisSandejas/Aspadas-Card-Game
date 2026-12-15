// Global SVG definitions shared by every illustration (patterns, gradients).
// Rendered once, invisibly, at the top of the app.
import { INK } from "./palette";
import { TEX } from "./textures";

export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden focusable="false">
      <defs>
        <pattern id="parchment" width="256" height="256" patternUnits="userSpaceOnUse">
          {TEX.parchment ? <image href={TEX.parchment} width="256" height="256" /> : <rect width="256" height="256" fill="#f1e4c6" />}
        </pattern>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="5" stroke={INK} strokeWidth="1.1" />
        </pattern>
        <pattern id="hatch-light" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={INK} strokeWidth="0.7" opacity="0.6" />
        </pattern>
        <pattern id="cross" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 V6 M0 0 H6" stroke={INK} strokeWidth="0.8" />
        </pattern>
        <pattern id="mail" width="6" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 2.5 A3 2.5 0 0 1 6 2.5" fill="none" stroke={INK} strokeWidth="0.8" />
        </pattern>
        <linearGradient id="gold-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8e7a6" />
          <stop offset="0.35" stopColor="#d4a948" />
          <stop offset="0.6" stopColor="#fbeab0" />
          <stop offset="1" stopColor="#9a7022" />
        </linearGradient>
        <linearGradient id="steel-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef1f2" />
          <stop offset="0.5" stopColor="#a9b1b5" />
          <stop offset="1" stopColor="#6b7378" />
        </linearGradient>
        <radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#2a1608" stopOpacity="0.45" />
        </radialGradient>
        {/* hand-drawn wobble: nudges every line a hair off true, like ink on rag paper */}
        <filter id="rough" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* modelling: light falls from the upper left, as in the old plates */}
        <linearGradient id="vol-x" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1a0f08" stopOpacity="0.16" />
          <stop offset="0.28" stopColor="#fff6e0" stopOpacity="0.2" />
          <stop offset="0.55" stopColor="#1a0f08" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0f08" stopOpacity="0.42" />
        </linearGradient>
        <linearGradient id="vol-y" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6e0" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#1a0f08" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0f08" stopOpacity="0.38" />
        </linearGradient>
        <radialGradient id="vol-r" cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" stopColor="#fff6e0" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#1a0f08" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0f08" stopOpacity="0.4" />
        </radialGradient>
        {/* engraved line work for skies and waters */}
        <pattern id="engr-h" width="8" height="2.2" patternUnits="userSpaceOnUse">
          <line x1="0" y1="1.1" x2="8" y2="1.1" stroke="#2a1a0f" strokeWidth="0.45" />
        </pattern>
        <pattern id="engr-d" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
          <line x1="0" y1="0" x2="0" y2="3" stroke="#2a1a0f" strokeWidth="0.45" />
        </pattern>
        <linearGradient id="engr-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="sky-mask" maskContentUnits="objectBoundingBox">
          <rect width="1" height="1" fill="url(#engr-fade)" />
        </mask>
        {/* foxing: the brown spots of old paper */}
        <radialGradient id="fox" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#8a5a2a" stopOpacity="0.28" />
          <stop offset="1" stopColor="#8a5a2a" stopOpacity="0" />
        </radialGradient>
        <filter id="plate" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="11" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="0.9" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <linearGradient id="flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#f6d27a" />
          <stop offset="0.35" stopColor="#e89a3a" />
          <stop offset="0.75" stopColor="#c04a1a" />
          <stop offset="1" stopColor="#7d2a10" />
        </linearGradient>
        <pattern id="speckle" width="40" height="40" patternUnits="userSpaceOnUse">
          {[[3, 5], [17, 2], [29, 11], [8, 21], [22, 26], [35, 33], [13, 36], [31, 19], [2, 30], [25, 7]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 ? 0.6 : 0.9} fill="#5a3a1a" opacity={0.35} />
          ))}
        </pattern>
        <filter id="soft-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
    </svg>
  );
}
