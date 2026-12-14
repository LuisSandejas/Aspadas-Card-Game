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
        <filter id="soft-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
    </svg>
  );
}
